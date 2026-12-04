# BIG BURGUER — plataforma de pedidos (base em evolução)

Protótipo responsivo de pedidos online para hamburgueria. O projeto usa HTML, CSS e JavaScript sem build step.

## Executar localmente

Abra `index.html` no navegador ou use a extensão Live Server do VS Code/Codex.

## O que funciona nesta demonstração

- Catálogo por categorias e busca.
- Detalhe do produto com opções obrigatórias/opcionais, adicionais, observações e quantidade.
- Sacola persistida no navegador.
- Checkout demonstrativo com dados de entrega/retirada e escolha Pix/cartão/dinheiro.
- Registro local de pedidos e histórico no navegador.
- Painel administrativo separado para produtos, imagens e opções (requer configuração Cloudflare).

## O que NÃO está ligado ainda

Pagamentos, confirmação, envio automático ao WhatsApp, cálculo de frete e pedidos centralizados ainda não estão ligados. O checkout registra pedidos de demonstração no `localStorage`. Não inserir dados reais de cartão.

## Arquitetura de produção — instalação independente por estabelecimento

Cada hamburgueria terá seu próprio deploy, banco, credenciais e domínio/subdomínio:

- Frontend: Cloudflare Pages.
- API: Cloudflare Workers (rotas `/api/*`).
- Banco: Cloudflare D1, um banco por estabelecimento.
- Fotos: Cloudflare R2 ou armazenamento compatível.
- Pagamento: Mercado Pago Checkout Transparente / Orders API, credenciais do próprio estabelecimento guardadas como secrets no Worker.
- WhatsApp: WhatsApp Cloud API (ou integração autorizada equivalente), credenciais em secrets. Alternativa de primeira versão: link `wa.me` montado após criar o pedido, exigindo ação do operador/cliente.

### Fluxo de pagamento obrigatório

1. Frontend envia apenas IDs/quantidades/opções; API recalcula os preços no banco.
2. API cria pedido `pending_payment` e cria a ordem Pix/cartão no Mercado Pago.
3. API devolve somente dados públicos do pagamento (QR/copia e cola ou estado do cartão).
4. Webhook recebe evento, valida assinatura e consulta a ordem no Mercado Pago antes de marcar como `paid`.
5. Somente pedido pago (ou pagamento em dinheiro explicitamente escolhido) entra na fila de preparo.
6. Notificação WhatsApp é enviada pelo backend após persistir o pedido; implementar idempotência para não duplicar alertas.

Nunca colocar Access Token do Mercado Pago, token do WhatsApp ou segredos no frontend/GitHub. Cartões devem ser tokenizados pelos componentes/SDK oficiais do Mercado Pago; não armazenar PAN/CVV.

## Próximas entregas

1. Implementar criação de pedidos no Worker + D1.
2. CRUD de cupons, horários e taxas de entrega.
3. Integração Mercado Pago em ambiente de teste, webhooks e idempotência.
4. Notificação WhatsApp e gestão de status.
5. Testes de segurança, acessibilidade, mobile e publicação.

## Publicação gratuita inicial

Conectar este diretório a um repositório GitHub e criar um projeto Cloudflare Pages apontando para a raiz do repositório. Como é HTML/CSS/JS puro, não há comando de build; diretório de saída `/`. Publicar o Worker no mesmo domínio para que as rotas relativas `/api/*` funcionem.


## Fotografias próprias dos produtos

As imagens dos produtos devem ser adicionadas em `assets/products/` com estes nomes (preferencialmente WebP, proporção quadrada):

- `big-classico.webp` — Big Clássico
- `duplo-defumado.webp` — Duplo Defumado
- `crocante-bbq.webp` — Crocante BBQ
- `batata-da-casa.webp` — Batata da Casa
- `aneis-de-cebola.webp` — Anéis de Cebola
- `refrigerante-lata.webp` — Refrigerante Lata
- `milk-shake.webp` — Milk-shake
- `combo-big.webp` — Combo Big

O site já procura automaticamente esses arquivos. Enquanto uma foto não for enviada, o card mostra um espaço reservado. As imagens devem ser fotos autorizadas pela própria hamburgueria.

## Observação sobre dados e pedidos

O checkout e os pedidos de clientes continuam demonstrativos e usam o armazenamento local. O painel administrativo usa D1 e R2 quando os bindings e credenciais do Worker estão configurados; a loja mantém dados locais de demonstração quando a API não está disponível.


## Logo oficial

A logo da marca fica em `assets/logo-big-burguer.png` e é usada no cabeçalho e no rodapé. Para trocar futuramente, mantenha esse nome de arquivo ou atualize o caminho no `index.html`.


## NOVO — Montador interativo de hambúrguer

A página agora inclui a seção `Monte seu hambúrguer`, com prévia em camadas usando os PNGs transparentes de `assets/ingredients/`. O cliente pode adicionar e remover ingredientes, ver o total ser atualizado e enviar o lanche personalizado para a sacola existente.

### Como ajustar os preços dos ingredientes

Abra `app.js` e procure por `const builderIngredients` (perto do final do arquivo). Cada ingrediente tem uma propriedade `price`, em reais. Exemplo:

- `price: 0` = incluso no preço
- `price: 4` = adicional de R$ 4,00
- `price: 12` = adicional de R$ 12,00

Os valores que vieram nesta versão são apenas sugestões iniciais para demonstrar o cálculo. **Antes de publicar, substitua-os pelos preços aprovados pela hamburgueria.** Os pães estão como inclusos (R$ 0,00). O sistema exige pão inferior, pão superior e pelo menos uma carne antes de permitir adicionar o hambúrguer personalizado à sacola.

### Como abrir

1. Extraia o arquivo ZIP inteiro para uma pasta do computador.
2. Abra `index.html` no Chrome (ou use a extensão Live Server no VS Code).
3. Clique em `Monte seu hambúrguer` no menu ou no botão principal.
4. Teste adicionar e remover ingredientes e enviar para a sacola.

### Importante sobre pedidos e pagamentos

O montador está integrado à sacola e ao checkout demonstrativo que já existiam no projeto. Assim como descrito acima, esta versão ainda não cobra pagamentos reais nem envia pedidos automaticamente para a loja. A integração real de pagamento, banco de dados e WhatsApp precisa ser configurada antes de receber pedidos de clientes.


## Painel administrativo separado (nova implementação)

O painel fica em `admin.html` e também é servido pela rota amigável `/admin`. A loja pública mantém seu catálogo, sacola e checkout demonstrativo.

### Funcionalidades implementadas

- Login administrativo com e-mail e senha validados no Worker.
- Sessões revogáveis com cookie HttpOnly, Secure e SameSite=Strict, validade de 8 horas e limite de tentativas de login.
- Listagem, cadastro, edição e exclusão de produtos.
- Edição de nome, descrição, categoria, preço, disponibilidade e destaque.
- Grupos de opções obrigatórias ou opcionais com adicionais e preços; o catálogo público carrega esses grupos do D1.
- Upload de imagem JPG, PNG, WebP ou AVIF de até 5 MB para Cloudflare R2.
- O catálogo público consulta `/api/menu` quando a API está publicada; se não houver API, mantém o catálogo local de demonstração.

### Configuração obrigatória antes de publicar

1. Crie o banco D1 e o bucket R2 na Cloudflare.
2. Execute `db/schema.sql` no banco D1.
3. Preencha `database_id` em `wrangler.example.toml` e configure o Worker com os bindings `DB` e `PRODUCT_IMAGES`.
4. Configure `APP_ORIGIN` com a origem exata da loja, por exemplo `https://seudominio.com` (sem barra no final). Configure o Worker para receber as rotas `/api/*` no mesmo domínio da loja.
5. Gere o hash PBKDF2 da senha administrativa em um terminal com Node.js:

```bash
node -e "const c=require('crypto'); const p=process.argv[1]; const s=c.randomBytes(16).toString('base64url'); const i=310000; console.log(s+':'+i+':'+c.pbkdf2Sync(p,s,i,32,'sha256').toString('base64url'))" "SUA_SENHA_FORTE"
```

6. Cadastre os secrets no Worker:

```bash
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD_HASH
```

- `ADMIN_EMAIL`: e-mail que será usado no login.
- `ADMIN_PASSWORD_HASH`: resultado do comando PBKDF2 acima (não coloque a senha em texto puro).
7. Publique os arquivos estáticos da pasta e o Worker. Acesse `https://SEU-DOMINIO.com/admin`.

**Atenção:** sem configurar D1, R2, secrets e rotas no Cloudflare, a tela administrativa não autentica nem salva dados. Não existe senha padrão no código. Não publique o painel como se estivesse protegido antes de concluir a configuração.

### Limites que permanecem nesta etapa

O painel gerencia produtos, fotos e grupos de opções/adicionais. Gestão de pedidos no banco, checkout real, integração Mercado Pago e notificações WhatsApp ainda não estão implementadas. O montador visual continua usando sua lista fixa em `app.js`; os grupos de opções do cardápio são compatíveis com o formato de opções que o catálogo e o montador já entendem.
