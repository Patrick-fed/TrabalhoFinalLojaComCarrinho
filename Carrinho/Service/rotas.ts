import { API_URL } from "../Config/apiConfig";

export const ROTAS = {
  usuarios: `${API_URL}/usuarios`,
  login: `${API_URL}/login`,

  produtos: `${API_URL}/produtos`,
  produtoPorId: (id: number) => `${API_URL}/produtos/${id}`,

  categorias: `${API_URL}/categorias`,
  formasPagamento: `${API_URL}/formas-pagamento`,

  carrinho: `${API_URL}/carrinho`,

  itensCarrinho: `${API_URL}/carrinho/itens`,

  itemCarrinho: (produtoId: number) =>
    `${API_URL}/carrinho/itens/${produtoId}`,

  compras: `${API_URL}/compras`,

  comprasPorUsuario: (usuarioId: string) =>
    `${API_URL}/compras?usuarioId=${encodeURIComponent(usuarioId)}`,

  compraPorId: (id: number) => `${API_URL}/compras/${id}`,
};
