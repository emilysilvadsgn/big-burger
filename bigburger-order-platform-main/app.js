const productPhotos = {1:'./assets/products/big-classico.webp',2:'./assets/products/duplo-defumado.webp',3:'./assets/products/crocante-bbq.webp',4:'./assets/products/batata-da-casa.webp',5:'./assets/products/aneis-de-cebola.webp',6:'./assets/products/refrigerante-lata.webp',7:'./assets/products/milk-shake.webp',8:'./assets/products/combo-big.webp'};
const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const escapeHtml = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seedProducts = [
 {id:1,name:'Big Clássico',category:'Hambúrgueres',description:'Blend bovino 160g, queijo cheddar, alface, tomate e molho da casa no pão brioche.',price:29.9,available:true,featured:true,options:[{name:'Ponto da carne',required:true,type:'radio',items:[['Ao ponto','0'],['Bem passado','0']]},{name:'Adicionais',required:false,type:'check',items:[['Bacon crocante','5'],['Cheddar extra','4'],['Cebola caramelizada','3.5']]}]},
 {id:2,name:'Duplo Defumado',category:'Hambúrgueres',description:'Dois blends de  smash, queijo prato, bacon e maionese defumada.',price:36.9,available:true,featured:true,options:[{name:'Adicionais',required:false,type:'check',items:[['Bacon extra','5'],['Queijo extra','4']]}]},
 {id:3,name:'Crocante BBQ',category:'Hambúrgueres',description:'Burger 160g, onion rings, cheddar e barbecue artesanal.',price:34.9,available:true,featured:false,options:[{name:'Remover ingredientes',required:false,type:'check',items:[['Sem cebola','0'],['Sem molho BBQ','0']]}]},
 {id:4,name:'Batata da Casa',category:'Acompanhamentos',description:'Batatas douradas e crocantes com tempero especial.',price:16.9,available:true,featured:true,options:[{name:'Adicionais',required:false,type:'check',items:[['Cheddar cremoso','5'],['Bacon','5']]}]},
 {id:5,name:'Anéis de Cebola',category:'Acompanhamentos',description:'Porção de onion rings empanadas e crocantes.',price:18.9,available:true,featured:false,options:[]},
 {id:6,name:'Refrigerante Lata',category:'Bebidas',description:'Lata 350ml. Consulte os sabores disponíveis.',price:6.5,available:true,featured:false,options:[{name:'Sabor',required:true,type:'radio',items:[['Cola','0'],['Guaraná','0'],['Laranja','0']]}]},
 {id:7,name:'Milk-shake',category:'Bebidas',description:'Milk-shake cremoso 400ml.',price:18.9,available:true,featured:false,options:[{name:'Sabor',required:true,type:'radio',items:[['Chocolate','0'],['Morango','0'],['Ovomaltine','3']]}]},
 {id:8,name:'Combo Big',category:'Combos',description:'Big Clássico + batata pequena + refrigerante lata.',price:44.9,available:true,featured:true,options:[{name:'Bebida',required:true,type:'radio',items:[['Cola','0'],['Guaraná','0']]},{name:'Adicionais',required:false,type:'check',items:[['Cheddar extra no burger','4']]}]}
];
let products = JSON.parse(localStorage.getItem('brasa_products')||'null') || seedProducts;
let cart = JSON.parse(localStorage.getItem('brasa_cart')||'[]');
let orders = JSON.parse(localStorage.getItem('brasa_orders')||'[]');
let activeCategory='Todos', selectedProduct=null, selectedOptions=[], selectedQty=1, currentAdminTab='products';
const $=s=>document.querySelector(s);
const persist=()=>{localStorage.setItem('brasa_products',JSON.stringify(products));localStorage.setItem('brasa_cart',JSON.stringify(cart));localStorage.setItem('brasa_orders',JSON.stringify(orders));};
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
function showModal(id){closeAll();$('#'+id).classList.add('open');$('#scrim').classList.add('show')}
function closeAll(){document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));$('#cartDrawer').classList.remove('open');$('#scrim').classList.remove('show')}
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closeAll));$('#scrim').addEventListener('click',closeAll);
function renderCategories(){const cats=['Todos',...new Set(products.map(p=>p.category))];$('#categories').innerHTML=cats.map(c=>`<button class="category-chip ${c===activeCategory?'active':''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;renderCategories();renderProducts()})}
function renderProducts(){const q=$('#searchInput').value.toLowerCase();const list=products.filter(p=>p.available&&(activeCategory==='Todos'||p.category===activeCategory)&&(p.name.toLowerCase().includes(q)||p.description.toLowerCase().includes(q)));$('#productGrid').innerHTML=list.length?list.map(p=>`<article class="product-card"><div class="product-photo">${(p.image_url||productPhotos[p.id])?`<img src="${escapeHtml(p.image_url||productPhotos[p.id])}" alt="${escapeHtml(p.name)}" loading="lazy" onload="this.nextElementSibling?.remove()" onerror="this.remove()">`:''}<span>FOTO DO PRODUTO</span></div><div class="product-info"><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description)}</p><div class="product-bottom"><span class="price">${money(p.price)}</span><button class="add-button" data-product="${p.id}" aria-label="Adicionar ${escapeHtml(p.name)}">+</button></div></div></article>`).join(''):'<p>Nenhum produto encontrado nesta categoria.</p>';document.querySelectorAll('[data-product]').forEach(b=>b.onclick=()=>openProduct(+b.dataset.product))}
$('#searchInput').addEventListener('input',renderProducts);
function openProduct(id){selectedProduct=products.find(p=>p.id===id);selectedOptions=[];selectedQty=1;const opts=(selectedProduct.options||[]).map((g,gi)=>`<div class="option-group"><h4>${escapeHtml(g.name)} ${g.required?'<small>· escolha obrigatória</small>':'<small>· opcional</small>'}</h4>${g.items.map((it,ii)=>`<div class="option-row"><label><input type="${g.type==='radio'?'radio':'checkbox'}" name="opt-${gi}" data-group="${gi}" data-item="${ii}" ${g.type==='radio'&&ii===0?'':' '}> ${escapeHtml(it[0])}</label><span>${+it[1]?'+ '+money(+it[1]):'Grátis'}</span></div>`).join('')}</div>`).join('');$('#productModalContent').innerHTML=`<div class="product-modal-layout"><div class="modal-product-photo">${(selectedProduct.image_url||productPhotos[selectedProduct.id])?`<img src="${escapeHtml(selectedProduct.image_url||productPhotos[selectedProduct.id])}" alt="${escapeHtml(selectedProduct.name)}" onerror="this.remove()">`:''}<span>FOTO DO PRODUTO</span></div><div><span class="eyebrow">${escapeHtml(selectedProduct.category)}</span><h2>${escapeHtml(selectedProduct.name)}</h2><p>${escapeHtml(selectedProduct.description)}</p><b>${money(selectedProduct.price)}</b></div></div>${opts}<div class="field"><label>Observações para a cozinha</label><textarea id="productNotes" placeholder="Ex.: sem cebola, molho à parte..."></textarea></div><div class="modal-footer"><div class="qty-picker"><button id="qtyMinus">−</button><b id="qtyValue">1</b><button id="qtyPlus">+</button></div><button class="primary-button" id="addToCart">Adicionar · ${money(selectedProduct.price)}</button></div>`;showModal('productModal');$('#qtyMinus').onclick=()=>{selectedQty=Math.max(1,selectedQty-1);updateModalTotal()};$('#qtyPlus').onclick=()=>{selectedQty++;updateModalTotal()};document.querySelectorAll('[data-group]').forEach(el=>el.onchange=updateModalTotal);$('#addToCart').onclick=addSelectedToCart}
function selectedExtras(){let extras=[];document.querySelectorAll('#productModalContent [data-group]:checked').forEach(el=>{const g=selectedProduct.options[+el.dataset.group],it=g.items[+el.dataset.item];extras.push({name:it[0],price:+it[1]})});return extras}
function updateModalTotal(){const extras=selectedExtras();const total=(selectedProduct.price+extras.reduce((s,x)=>s+x.price,0))*selectedQty;$('#qtyValue').textContent=selectedQty;$('#addToCart').textContent=`Adicionar · ${money(total)}`}
function addSelectedToCart(){for(const [i,g] of (selectedProduct.options||[]).entries()){if(g.required&&!document.querySelector(`#productModalContent [data-group="${i}"]:checked`)){toast(`Escolha uma opção em: ${g.name}`);return}}const extras=selectedExtras();cart.push({key:crypto.randomUUID(),id:selectedProduct.id,name:selectedProduct.name,base:selectedProduct.price,extras,qty:selectedQty,notes:$('#productNotes').value,unit:selectedProduct.price+extras.reduce((s,x)=>s+x.price,0)});persist();renderCart();closeAll();toast('Adicionado à sacola!')}
function total(){return cart.reduce((s,x)=>s+x.unit*x.qty,0)}
function cartLine(x){return `<div class="cart-line"><div><b>${x.qty}× ${escapeHtml(x.name)}</b><small>${escapeHtml(x.extras.map(e=>e.name).join(', ')||'Tradicional')}${x.notes?' · '+escapeHtml(x.notes):''}</small><small>${money(x.unit*x.qty)}</small></div><div class="qty-controls"><button data-dec="${x.key}">−</button><span>${x.qty}</span><button data-inc="${x.key}">+</button><button data-remove="${x.key}" title="Remover">×</button></div></div>`}
function renderCart(){const html=cart.length?cart.map(cartLine).join(''):'<div class="empty-cart"><div class="empty-icon">♧</div><b>Sua sacola está vazia</b><small>Adicione algo delicioso para começar.</small></div>';$('#drawerItems').innerHTML=html;$('#desktopCartItems').innerHTML=html;$('#drawerSubtotal').textContent=money(total());$('#desktopSubtotal').textContent=money(total());$('#cartCount').textContent=cart.reduce((s,x)=>s+x.qty,0);$('#desktopCartCount').textContent=cart.reduce((s,x)=>s+x.qty,0)+' itens';$('#desktopCheckout').disabled=!cart.length;document.querySelectorAll('[data-inc]').forEach(b=>b.onclick=()=>changeQty(b.dataset.inc,1));document.querySelectorAll('[data-dec]').forEach(b=>b.onclick=()=>changeQty(b.dataset.dec,-1));document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart=cart.filter(x=>x.key!==b.dataset.remove);persist();renderCart()})}
function changeQty(key,d){const x=cart.find(x=>x.key===key);if(x)x.qty+=d;cart=cart.filter(x=>x.qty>0);persist();renderCart()}
function openCart(){closeAll();$('#cartDrawer').classList.add('open');$('#scrim').classList.add('show')}
$('#openCart').onclick=openCart;$('#desktopCheckout').onclick=()=>openCheckout();$('#goCheckout').onclick=()=>cart.length?openCheckout():toast('Adicione produtos primeiro.');
function openCheckout(){if(!cart.length)return;closeAll();const summary=cart.map(x=>`<p>${x.qty}× ${escapeHtml(x.name)} <b style="float:right">${money(x.unit*x.qty)}</b></p>`).join('');$('#checkoutContent').innerHTML=`<span class="eyebrow">QUASE LÁ</span><h2>Finalizar pedido</h2><div class="checkout-grid"><form class="checkout-form" id="checkoutForm"><h3>1. Seus dados</h3><div class="two-fields"><div class="field"><label>Nome completo</label><input name="name" required placeholder="Seu nome"></div><div class="field"><label>WhatsApp</label><input name="phone" required placeholder="(00) 00000-0000"></div></div><h3>2. Como receber?</h3><div class="payment-choice"><label><input type="radio" name="fulfillment" value="Entrega" checked> Entrega</label><label><input type="radio" name="fulfillment" value="Retirada"> Retirar no local</label></div><div id="addressFields"><div class="field"><label>Endereço</label><input name="address" placeholder="Rua, avenida..."></div><div class="two-fields"><div class="field"><label>Número</label><input name="number" placeholder="Nº"></div><div class="field"><label>Bairro</label><input name="district" placeholder="Bairro"></div></div><div class="field"><label>Complemento / referência</label><input name="reference" placeholder="Apartamento, ponto de referência..."></div></div><h3>3. Pagamento</h3><div class="payment-choice"><label><input type="radio" name="payment" value="pix" checked> Pix</label><label><input type="radio" name="payment" value="card"> Cartão</label><label><input type="radio" name="payment" value="cash"> Dinheiro</label></div><div id="paymentFields"><div class="demo-warning">Demonstração: a cobrança Pix real e o formulário seguro de cartão serão conectados ao Mercado Pago na etapa de backend. Não insira dados reais de cartão nesta versão.</div></div><div class="field"><label>Observações do pedido</label><textarea name="notes" placeholder="Alguma informação importante?"></textarea></div><button class="primary-button full" type="submit">Confirmar pedido · ${money(total())}</button></form><aside class="checkout-summary"><h3>Resumo da sacola</h3>${summary}<p>Subtotal <b style="float:right">${money(total())}</b></p><p>Entrega <b style="float:right">A calcular</b></p><div class="summary-total">Total ${money(total())}</div></aside></div>`;showModal('checkoutModal');document.querySelectorAll('[name="fulfillment"]').forEach(r=>r.onchange=()=>$('#addressFields').style.display=document.querySelector('[name="fulfillment"]:checked').value==='Entrega'?'block':'none');document.querySelectorAll('[name="payment"]').forEach(r=>r.onchange=()=>{$('#paymentFields').innerHTML='<div class="demo-warning">'+(document.querySelector('[name="payment"]:checked').value==='pix'?'O QR Code Pix será gerado pelo Mercado Pago após a integração segura.':'O pagamento será processado pelo Mercado Pago. Não informe dados reais nesta demonstração.')+'</div>'});$('#checkoutForm').onsubmit=submitOrder}
function submitOrder(e){e.preventDefault();const fd=new FormData(e.target);const fulfillment=fd.get('fulfillment');if(fulfillment==='Entrega'&&(!fd.get('address')||!fd.get('number')||!fd.get('district'))){toast('Preencha o endereço de entrega.');return}const order={id:'BIG'+Date.now().toString().slice(-7),created:new Date().toISOString(),items:cart,total:total(),status:'Recebido (demonstração)',customer:{name:fd.get('name'),phone:fd.get('phone')},fulfillment,payment:fd.get('payment'),address:fulfillment==='Entrega'?`${fd.get('address')}, ${fd.get('number')} — ${fd.get('district')} ${fd.get('reference')||''}`:'Retirada no estabelecimento',notes:fd.get('notes')};orders.unshift(order);cart=[];persist();renderCart();closeAll();toast('Pedido demonstrativo registrado!');openOrders();}
function openOrders(){const phone=localStorage.getItem('brasa_phone')||'';const list=orders.filter(o=>!phone||o.customer.phone.replace(/\D/g,'')===phone.replace(/\D/g,''));$('#ordersList').innerHTML=list.length?list.map(o=>`<div class="order-card"><b>Pedido ${escapeHtml(o.id)} · ${money(o.total)}</b><small>${new Date(o.created).toLocaleString('pt-BR')} · ${escapeHtml(o.status)}<br>${o.items.map(i=>escapeHtml(i.qty+'× '+i.name)).join(', ')}</small></div>`).join(''):'<p>Seus pedidos aparecerão aqui após a primeira compra neste navegador.</p>';showModal('ordersModal')}
$('#ordersLink').onclick=openOrders;$('#accountBtn').onclick=()=>showModal('accountModal');$('#accountContinue').onclick=()=>{localStorage.setItem('brasa_phone',$('#accountPhone').value);toast('Telefone salvo neste navegador.');openOrders()};
$('#mobileMenu').onclick=()=>{toast('Use Cardápio e Ofertas rolando a página.');document.querySelector('#cardapio').scrollIntoView({behavior:'smooth'})};
$('#year').textContent=new Date().getFullYear();renderCategories();renderProducts();renderCart();


// ===== MONTADOR INTERATIVO BIG BURGUER =====
// Valores iniciais sugeridos: ajuste os preços conforme o cardápio real da loja.
const builderIngredients = [
  {id:'bun-bottom',name:'Pão de baixo',category:'Pães',file:'PARTE DE BAIXO DO PÃO.png',price:0,limit:1,position:'bottom'},
  {id:'bun-top',name:'Pão de cima',category:'Pães',file:'PARTE DE CIMA DO PÃO.png',price:0,limit:1,position:'top'},
  {id:'patty',name:'Hambúrguer bovino',category:'Carnes',file:'HAMBURGUER.png',price:12,position:'middle'},
  {id:'carne-sol',name:'Carne de sol desfiada',category:'Carnes',file:'CARNE DE SOL DESFIADA.png',price:8,position:'middle'},
  {id:'bacon',name:'Bacon',category:'Complementos',file:'BACON.png',price:5,position:'middle'},
  {id:'cheese-prato',name:'Queijo prato',category:'Queijos',file:'QUEIJO PRATO.png',price:4,position:'middle'},
  {id:'cheese-mussarela',name:'Queijo mussarela',category:'Queijos',file:'QUEIJO MUSSARELA.png',price:4,position:'middle'},
  {id:'cheese-coalho',name:'Queijo coalho',category:'Queijos',file:'QUEIJO COALHO.png',price:5,position:'middle'},
  {id:'tomato',name:'Tomate',category:'Complementos',file:'TOMATES.png',price:2,position:'middle'},
  {id:'pickle',name:'Picles',category:'Complementos',file:'PICLES.png',price:2,position:'middle'},
  {id:'onion-raw',name:'Cebola roxa',category:'Complementos',file:'CEBOLA CRUA.png',price:2,position:'middle'},
  {id:'onion-caramel',name:'Cebola caramelizada',category:'Complementos',file:'CEBOLA CARAMELIZADA.png',price:3.5,position:'middle'},
  {id:'onion-rings',name:'Anéis de cebola',category:'Complementos',file:'ANEIS DE CEBOLA.png',price:4,position:'middle'}
];
let customBurger = [];
let builderCategory = 'Todos';
let builderSequence = 0;
const builderMoney = n => money(n);
function renderBuilder(){
  const list=builderIngredients.filter(i=>builderCategory==='Todos'||i.category===builderCategory);
  const holder=$('#builderIngredients');
  holder.innerHTML=list.map(i=>`<button type="button" class="builder-ingredient" data-add-ingredient="${i.id}">
    <span class="builder-ingredient-photo"><img src="./assets/ingredients/${encodeURIComponent(i.file)}" alt="${i.name}" loading="lazy"></span>
    <span class="builder-ingredient-info"><b>${i.name}</b><small>${i.price?'+ '+builderMoney(i.price):'Incluso'}</small></span><span class="builder-plus">+</span>
  </button>`).join('');
  holder.querySelectorAll('[data-add-ingredient]').forEach(b=>b.onclick=()=>addBuilderIngredient(b.dataset.addIngredient));
  document.querySelectorAll('[data-builder-cat]').forEach(b=>b.classList.toggle('active',b.dataset.builderCat===builderCategory));
  renderBurgerPreview();
}
function addBuilderIngredient(id){
  const item=builderIngredients.find(i=>i.id===id);
  if(!item)return;
  if(item.limit && customBurger.some(x=>x.id===id)){toast('Esse pão já foi selecionado.');return;}
  customBurger.push({...item,instance:++builderSequence});
  renderBurgerPreview();
}
function removeBuilderIngredient(instance){
  customBurger=customBurger.filter(x=>x.instance!==instance);
  renderBurgerPreview();
}
function renderBurgerPreview(){
  const stage=$('#burgerStage'), stack=$('#burgerStack');
  const ordered=[...customBurger].sort((a,b)=>{
    const rank=x=>x.position==='bottom'?0:x.position==='top'?2:1;
    return rank(a)-rank(b)||a.instance-b.instance;
  });
  stage.classList.toggle('has-burger',ordered.length>0);
  stack.innerHTML=ordered.map((i,index)=>`<img class="burger-layer ${i.position==='bottom'?'layer-bottom':i.position==='top'?'layer-top':'layer-middle'}" src="./assets/ingredients/${encodeURIComponent(i.file)}" alt="${i.name}" style="--layer-index:${index}" />`).join('');
  $('#builderLayerCount').textContent=`${customBurger.length} ${customBurger.length===1?'ingrediente':'ingredientes'}`;
  $('#builderSelected').innerHTML=customBurger.length?customBurger.map(i=>`<span class="builder-selected-chip">${i.name}<button type="button" data-remove-ingredient="${i.instance}" aria-label="Remover ${i.name}">×</button></span>`).join(''):'<span class="builder-empty-tag">Nenhum ingrediente selecionado</span>';
  $('#builderSelected').querySelectorAll('[data-remove-ingredient]').forEach(b=>b.onclick=()=>removeBuilderIngredient(+b.dataset.removeIngredient));
  const total=customBurger.reduce((s,i)=>s+i.price,0);
  $('#builderTotal').textContent=builderMoney(total);
  $('#addCustomBurger').disabled=!customBurger.length;
  $('#addCustomBurger').textContent=`Adicionar à sacola · ${builderMoney(total)}`;
}
document.querySelectorAll('[data-builder-cat]').forEach(b=>b.addEventListener('click',()=>{builderCategory=b.dataset.builderCat;renderBuilder();}));
$('#clearBurger').addEventListener('click',()=>{customBurger=[];renderBurgerPreview();});
$('#addCustomBurger').addEventListener('click',()=>{
  if(!customBurger.length){toast('Escolha pelo menos um ingrediente.');return;}
  if(!customBurger.some(i=>i.id==='bun-bottom')||!customBurger.some(i=>i.id==='bun-top')){
    toast('Para finalizar, escolha o pão de baixo e o pão de cima.');return;
  }
  if(!customBurger.some(i=>['patty','carne-sol'].includes(i.id))){
    toast('Adicione pelo menos uma opção de carne.');return;
  }
  const extras=customBurger.map(i=>({name:i.name,price:i.price}));
  const unit=extras.reduce((s,x)=>s+x.price,0);
  cart.push({key:crypto.randomUUID(),id:'custom',name:'Big Burguer Personalizado',base:unit,extras,qty:1,notes:'Montado pelo cliente no montador interativo',unit,custom:true});
  persist();renderCart();customBurger=[];renderBurgerPreview();toast('Seu hambúrguer personalizado foi para a sacola!');
  openCart();
});
renderBuilder();

// Quando a API Cloudflare estiver publicada, o catálogo administrativo passa a ser a fonte pública.
(async function loadPublishedMenu(){
  try{
    const response=await fetch('/api/menu',{headers:{'Accept':'application/json'}});
    if(!response.ok)return;
    const data=await response.json();
    if(!Array.isArray(data.products))return;
    products=data.products.map(p=>({
      id:Number(p.id),name:p.name,category:p.category||'Outros',
      description:p.description||'',price:Number(p.price??(p.price_cents||0)/100),
      available:!!p.available,featured:!!p.featured,image_url:p.image_url,
      options:Array.isArray(p.options)?p.options:[]
    }));
    localStorage.setItem('brasa_products',JSON.stringify(products));
    renderCategories();renderProducts();
  }catch(error){console.info('Catálogo local mantido: API ainda não publicada.')}
})();
