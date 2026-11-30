import { API_KEY, API_URL } from "../Config/apiConfig";
import {
  MENSAGENS_VALIDACAO,
  MENSAGEM_ERRO_PADRAO,
  obterMensagemErro,
} from "../Constants/mensagensErro";
import type {
  Conta,
  Credenciais,
  DadosCadastro,
  ErroAutenticacao,
} from "../Types/auth";
import { normalizarEmail, validarEmail } from "../Utils/validacoes";
import { ROTAS } from "./rotas";
import { carregarSessao, limparSessao, salvarSessao } from "./sessao";

type Operacao = "cadastro" | "login";

type RespostaHttp = {
  status: number;
  dados: unknown;
};

function criarErro(codigo: string, mensagem: string): ErroAutenticacao {
  return { codigo, mensagem };
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function ehNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

const ALFABETO_BASE64 =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodificarUtf8(bytes: number[]): string {
  let texto = "";
  let indice = 0;

  while (indice < bytes.length) {
    const atual = bytes[indice];

    if (atual < 0x80) {
      texto += String.fromCharCode(atual);
      indice += 1;
    } else if (atual < 0xe0 && indice + 1 < bytes.length) {
      texto += String.fromCharCode(
        ((atual & 0x1f) << 6) | (bytes[indice + 1] & 0x3f)
      );
      indice += 2;
    } else if (indice + 2 < bytes.length) {
      texto += String.fromCharCode(
        ((atual & 0x0f) << 12) |
          ((bytes[indice + 1] & 0x3f) << 6) |
          (bytes[indice + 2] & 0x3f)
      );
      indice += 3;
    } else {
      indice += 1;
    }
  }

  return texto;
}

function decodificarBase64Url(valor: string): string {
  const base64 = valor.replace(/-/g, "+").replace(/_/g, "/");
  const bytes: number[] = [];

  for (let indice = 0; indice < base64.length; indice += 4) {
    const c1 = ALFABETO_BASE64.indexOf(base64[indice]);
    const c2 = ALFABETO_BASE64.indexOf(base64[indice + 1] ?? "=");
    const c3 = ALFABETO_BASE64.indexOf(base64[indice + 2] ?? "=");
    const c4 = ALFABETO_BASE64.indexOf(base64[indice + 3] ?? "=");

    if (c1 < 0 || c2 < 0) {
      break;
    }

    bytes.push((c1 << 2) | (c2 >> 4));

    if (c3 >= 0) {
      bytes.push(((c2 & 0x0f) << 4) | (c3 >> 2));
    }

    if (c4 >= 0) {
      bytes.push(((c3 & 0x03) << 6) | c4);
    }
  }

  return decodificarUtf8(bytes);
}

function decodificarToken(token: string): Record<string, unknown> | null {
  const partes = token.split(".");

  if (partes.length < 2) {
    return null;
  }

  try {
    const dados: unknown = JSON.parse(decodificarBase64Url(partes[1]));
    return ehRegistro(dados) ? dados : null;
  } catch {
    return null;
  }
}

function mensagemServidor(dados: unknown): string | null {
  if (!ehRegistro(dados) || typeof dados.erro !== "string") {
    return null;
  }

  const mensagem = dados.erro.trim();
  return mensagem.length > 0 ? mensagem : null;
}

function erroPorStatus(status: number, operacao: Operacao): ErroAutenticacao {
  if (operacao === "cadastro" && status === 409) {
    return criarErro("http_409", obterMensagemErro("http_409"));
  }

  if (operacao === "login" && status === 401) {
    return criarErro("http_401", obterMensagemErro("http_401"));
  }

  if (status === 400) {
    return criarErro("http_400", obterMensagemErro("http_400"));
  }

  if (status === 401 || status === 403) {
    return criarErro("http_401", obterMensagemErro("http_401"));
  }

  if (status >= 500) {
    return criarErro("http_500", obterMensagemErro("http_500"));
  }

  return criarErro("desconhecido", MENSAGEM_ERRO_PADRAO);
}

function falhar(
  resposta: RespostaHttp,
  operacao: Operacao
): never {
  const detalhe = mensagemServidor(resposta.dados);

  if (detalhe) {
    const base = erroPorStatus(resposta.status, operacao);
    throw criarErro(base.codigo, detalhe);
  }

  throw erroPorStatus(resposta.status, operacao);
}

async function requisitar(
  url: string,
  method: "GET" | "POST",
  body?: unknown
): Promise<RespostaHttp> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (API_KEY) {
    headers["x-api-key"] = API_KEY;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let resposta: Response;

  try {
    resposta = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw criarErro("rede", obterMensagemErro("rede"));
  }

  let dados: unknown = null;
  let texto: string | null = null;

  try {
    texto = await resposta.text();
  } catch {
    texto = null;
  }

  if (texto !== null && texto.trim().length > 0) {
    try {
      dados = JSON.parse(texto) as unknown;
    } catch {
      dados = null;
    }
  }

  return { status: resposta.status, dados };
}

function converterConta(valor: unknown): Conta {
  if (!ehRegistro(valor)) {
    throw criarErro("resposta_invalida", obterMensagemErro("resposta_invalida"));
  }

  const { id, nome, email } = valor;

  if (
    !ehNumeroFinito(id) ||
    !Number.isInteger(id) ||
    id < 1 ||
    typeof nome !== "string" ||
    nome.trim().length === 0 ||
    typeof email !== "string" ||
    email.trim().length === 0
  ) {
    throw criarErro("resposta_invalida", obterMensagemErro("resposta_invalida"));
  }

  return {
    id: String(id),
    nome: nome.trim(),
    email: email.trim(),
    token: "",
  };
}

function converterRespostaLogin(valor: unknown, email: string): Conta {
  if (!ehRegistro(valor)) {
    throw criarErro("resposta_invalida", obterMensagemErro("resposta_invalida"));
  }

  const { token, usuario } = valor;

  if (typeof token !== "string" || token.trim().length === 0) {
    throw criarErro("resposta_invalida", obterMensagemErro("resposta_invalida"));
  }

  let conta: Conta;

  if (usuario !== undefined) {
    conta = converterConta(usuario);
  } else {
    const dadosToken = decodificarToken(token);

    if (!dadosToken) {
      throw criarErro(
        "resposta_invalida",
        obterMensagemErro("resposta_invalida")
      );
    }

    conta = converterConta({ ...dadosToken, email });
  }

  return { ...conta, token: token.trim() };
}

function validarCredenciais(credenciais: Credenciais): string {
  const email = normalizarEmail(credenciais.email);
  const erroEmail = validarEmail(email);

  if (erroEmail) {
    throw criarErro("http_400", erroEmail);
  }

  if (credenciais.senha.trim().length === 0) {
    throw criarErro("http_400", MENSAGENS_VALIDACAO.camposObrigatorios);
  }

  if (credenciais.senha.length < 6) {
    throw criarErro("http_400", MENSAGENS_VALIDACAO.senhaCurta);
  }

  return email;
}

async function solicitarLogin(credenciais: Credenciais): Promise<Conta> {
  const email = validarCredenciais(credenciais);

  const resposta = await requisitar(ROTAS.login, "POST", {
    email,
    senha: credenciais.senha,
  });

  if (resposta.status !== 200) {
    falhar(resposta, "login");
  }

  const conta = converterRespostaLogin(resposta.dados, email);
  await salvarSessao(conta);

  return conta;
}

export async function cadastrarUsuario(
  dados: DadosCadastro
): Promise<Conta> {
  const nome = dados.nome.trim();

  if (nome.length === 0) {
    throw criarErro("http_400", MENSAGENS_VALIDACAO.nomeObrigatorio);
  }

  const email = validarCredenciais(dados);

  const resposta = await requisitar(ROTAS.usuarios, "POST", {
    nome,
    email,
    senha: dados.senha,
  });

  if (resposta.status !== 201) {
    falhar(resposta, "cadastro");
  }

  converterConta(resposta.dados);

  return solicitarLogin(dados);
}

export async function entrar(credenciais: Credenciais): Promise<Conta> {
  return solicitarLogin(credenciais);
}

export async function sair(): Promise<void> {
  await limparSessao();
}

export async function restaurarSessao(): Promise<Conta | null> {
  return carregarSessao();
}
