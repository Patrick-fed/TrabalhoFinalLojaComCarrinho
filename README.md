# TrabalhoFinalLojaComCarrinho

## API

- URL atual: `https://loja-api-wheat.vercel.app`
- URL alternativa: `https://api-loja-5fmj.onrender.com`
- Autenticação: `Bearer token` obtido em `POST /login` ou header `x-api-key`.
- Configuração: `Carrinho/.env` (copiar de `Carrinho/.env.example`).

As rotas ficam centralizadas em `Carrinho/Service/rotas.ts` (mesmo contrato nas duas APIs):

| Método | Rota | Uso |
|---|---|---|
| POST | `/usuarios` | Cadastro |
| POST | `/login` | Login (retorna `{ token }`) |
| GET | `/produtos` | Catálogo (aceita `busca` e `categoria`) |
| GET | `/produtos/:id` | Detalhes do produto |
| GET | `/categorias` | Categorias |
| GET | `/formas-pagamento` | Formas de pagamento |
| GET | `/carrinho` | Carrinho do usuário autenticado |
| POST | `/carrinho/itens` | Adicionar item (na Vercel soma; na Render define) |
| PUT | `/carrinho/itens/:produtoId` | Definir quantidade exata (somente Vercel) |
| DELETE | `/carrinho/itens/:produtoId` | Remover item |
| DELETE | `/carrinho` | Limpar carrinho |
| POST | `/compras` | Finalizar compra (retorna a compra; na alternativa, só `{ status }`) |
| GET | `/compras?usuarioId=:usuarioId` | Listar compras |

Os chamadores das rotas estão em `Carrinho/Service/auth.ts`, `catalogo.ts`, `carrinho.ts` e `compras.ts`.
