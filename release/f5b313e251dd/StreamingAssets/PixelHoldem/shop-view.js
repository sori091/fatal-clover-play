/* The shop is a view of the existing HoldemGame ledger. */
const CloverShop = (() => {
  const descriptions = [
    '이번 라운드 내 실제 누적 배팅의 30%를 무료 팟으로 추가합니다. 추가 콜은 요구하지 않습니다.',
    '양쪽 배팅을 30% 줄이고, 감소분의 70%를 각각 환급합니다.',
    '손패에 카드 1장을 추가합니다. 쇼다운의 선택 후보가 늘어납니다.',
    '상대 손패 1장을 골라 확인합니다.',
    '이 방에서 나갈 수 있는 유일한 방법.'
  ];
  const art = ['boost','refund','extra','peek','key'];
  function sprite(id,cls='') {
    return `<img class="shop-sprite ${cls}" src="shop-sprites/${id}.png" alt="" draggable="false">`;
  }

  // Reuse the original indexed sprites. Only these short strips are composited during idle.
  const films=new Map();
  function installFilm(host,name,width,height,frames,draw) {
    const image=host.querySelector('img');
    function attach() {
      if (!host.isConnected || !image.naturalWidth) return;
      let strip=films.get(name);
      if (!strip) {
        strip=document.createElement('canvas');
        strip.width=width;strip.height=height*frames;
        const ctx=strip.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled=false;
        for (let i=0;i<frames;i++) {
          ctx.save();ctx.translate(0,i*height);
          draw(ctx,image,2*Math.PI*i/frames);
          ctx.restore();
        }
        films.set(name,strip);
      }
      host.append(strip);
      host.style.setProperty('--frames',String(frames));
      host.classList.add('has-film');
    }
    if (image.complete) attach();
    else image.addEventListener('load',attach,{once:true});
  }
  function dressBooth(el) {
    installFilm(el.querySelector('.shop-awning'),'awning',300,38,24,(ctx,image,phase)=>{
      for (let x=0;x<300;x+=3) {
        const ripple=phase-2*Math.PI*x/205;
        const hem=34+Math.round(1.9*Math.sin(ripple)+.55*Math.sin(2*ripple+.4));
        ctx.drawImage(image,x,0,3,34,x,0,3,hem);
      }
    });
    installFilm(el.querySelector('.shop-bell'),'bell',48,68,30,(ctx,image,phase)=>{
      ctx.translate(24,2);
      ctx.rotate(.106*Math.sin(phase)+.012*Math.sin(phase*2));
      ctx.drawImage(image,0,0,36,35,-18,-2,36,35);
      ctx.translate(0,32);
      ctx.rotate(.10*Math.sin(phase-.94));
      ctx.drawImage(image,0,34,36,30,-18,0,36,30);
    });
  }

  function mount(w) {
    const el=w.el, body=el.querySelector('.window-content'), bar=el.querySelector('.window-menu');
    el.querySelector('.window-title>span').textContent='상점 (SHOP)';
    bar.setAttribute('aria-label','상점 메뉴');
    const menus=[['file','파일'],['select','편집'],['search','검색'],['help','도움말']];
    bar.innerHTML=menus.map(([id,name])=>`<button type="button" data-shop-menu="${id}" aria-expanded="false">${name}</button>`).join('');
    const names=[...itemNames,'열쇠'];
    body.innerHTML=`<div class="shop-tools" hidden></div>
      <div class="shop-layout"><div class="shop-counter">
        <div class="shop-sign" role="img" aria-label="SHOP">${sprite('sign')}</div>
        <div class="shop-booth" aria-hidden="true">
          ${sprite('pillar','shop-post left')}${sprite('pillar','shop-post right')}
          <span class="shop-film shop-bell">${sprite('bell')}</span><span class="shop-keeper">${sprite('eyes','shop-eyes')}</span>
          <span class="shop-film shop-awning">${sprite('awning')}</span>
        </div>
        <div class="shop-shelf">${sprite('shelf','counter-edge')}</div>
        <div class="shop-grid" role="group" aria-label="상품 목록">
        ${names.map((name,i)=>`<button type="button" class="shop-tile" data-item="${i}" aria-pressed="false">${sprite(art[i])}<span class="tile-name">${name}</span><span class="sold" hidden>Sold Out</span></button>`).join('')}
        </div><p class="empty-search" hidden>일치하는 상품이 없습니다.</p>
      </div><section class="shop-detail" aria-label="선택한 상품">
        <div class="shop-wallet"><span>보유 칩</span><strong></strong></div>
        <div class="shop-sheet"><div class="detail-art"></div><h2></h2><p class="description"></p>
          <dl><div><dt>가격</dt><dd class="price"></dd></div><div><dt class="qty-title">보유</dt><dd class="qty"></dd></div></dl>
          <p class="shop-condition" role="status"></p><div class="shop-actions"><button class="shop-buy"></button><button class="shop-use">사용</button></div>
        </div><button class="back-shelf">상품 목록으로</button><button class="next-match">구매를 마치고 다음 판 →</button>
      </section></div>`;
    const q=s=>body.querySelector(s), tiles=Array.from(body.querySelectorAll('[data-item]'));
    const tools=q('.shop-tools'), detail=q('.shop-detail'), buy=q('.shop-buy'), use=q('.shop-use');
    let selectedItem=0, filter='', menu='',previousSelection=-1;

    function scrollToPart(part) {
      body.scrollTop+=part.getBoundingClientRect().top-body.getBoundingClientRect().top;
    }
    dressBooth(el);
    const keeper=q('.shop-keeper');
    w.shopCat=CloverShopCat.mount(w);
    for (const button of el.querySelectorAll('.window-title button')) {
      const perform=button.onclick;
      button.onclick=event=>{
        if (el.dataset.active==='false' && !w.minimized) focusApp('shop');
        w.shopCat.press(button,()=>perform.call(button,event));
      };
    }
    function react(purchased) {
      if (!settings.motion || el.classList.contains('cat-asleep') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      keeper.getAnimations().forEach(animation=>animation.cancel());
      const glance=purchased?'translateY(-2px) scaleY(1.16)':'translateY(1px) scaleY(.7)';
      keeper.animate([{transform:'none'}, {transform:glance,offset:.4}, {transform:'none'}],
        {duration:purchased?360:240,easing:'steps(3,end)'});
    }
    function choose(index,fromTile=false) {
      react(false);
      selectedItem=index;update();
      if(fromTile && detail.offsetTop>q('.shop-counter').offsetTop+12) {
        scrollToPart(detail);detail.querySelector('h2').focus({preventScroll:true});
      }
    }
    q('h2').tabIndex=-1;
    function setMenu(id) {
      menu=id;tools.hidden=!id;
      for(const b of bar.querySelectorAll('button'))b.setAttribute('aria-expanded',String(b.dataset.shopMenu===id));
      if(!id){tools.replaceChildren();return}
      if(id==='file')tools.innerHTML='<button data-window="min">최소화</button><button data-window="close">닫기</button>';
      if(id==='select')tools.innerHTML='<button data-step="-1">이전 상품</button><button data-step="1">다음 상품</button>';
      if(id==='help')tools.innerHTML='<p>대결이 끝나면 구매할 수 있습니다. 소모품은 종류별로 최대 5개까지 보관하며, 내 배팅 차례에 종류별로 한 라운드에 한 번 사용할 수 있습니다. 열쇠는 책상 서랍으로 배송됩니다.</p>';
      if(id==='search'){
        tools.innerHTML='<label>상품 검색 <input type="search" placeholder="이름으로 찾기"></label><button data-clear>전체 보기</button>';
        const input=tools.querySelector('input');input.value=filter;
        input.oninput=()=>{filter=input.value.trim().toLowerCase();update();};input.focus();
      }
      if(id!=='search') tools.insertAdjacentHTML('beforeend','<button type="button" data-dismiss aria-label="메뉴 닫기">×</button>');
      body.scrollTop=0;
    }
    bar.onclick=e=>{const b=e.target.closest('[data-shop-menu]');if(b)setMenu(menu===b.dataset.shopMenu?'':b.dataset.shopMenu)};
    tools.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.window){el.querySelector('[data-'+b.dataset.window+']').click();return}
      if(b.hasAttribute('data-clear')){filter='';update();setMenu('');return}
      if(b.dataset.step){
        const visible=tiles.filter(t=>!t.hidden);
        if(visible.length){const index=visible.findIndex(t=>+t.dataset.item===selectedItem);choose(+visible[(index+Number(b.dataset.step)+visible.length)%visible.length].dataset.item);}
      }
      setMenu('');
    };
    tiles.forEach((button,i)=>button.onclick=()=>{if(menu!=='search')setMenu('');choose(i,true)});
    q('.back-shelf').onclick=()=>{scrollToPart(q('.shop-grid'));tiles[selectedItem].focus({preventScroll:true})};
    q('.next-match').onclick=()=>execute(()=>{selected=[];game.next();focusApp('game')});
    function update() {
      const s=game.s,keyIndex=art.length-1,cap=HoldemGame.RULES.inventoryCap;
      const matches=names.map((name,i)=>(name+(i===keyIndex?' room key':'')).toLowerCase().includes(filter));
      if(!matches[selectedItem]&&matches.some(Boolean))selectedItem=matches.indexOf(true);
      for(const [i,t] of tiles.entries()){
        t.hidden=!matches[i];t.setAttribute('aria-pressed',String(selectedItem===i));
        t.querySelector('.sold').hidden=!(i===keyIndex?s.roomEscape>0:s.inventory[i]>=cap);
      }
      q('.shop-grid').classList.toggle('filtered',!!filter);
      const none=!matches.some(Boolean);
      q('.empty-search').hidden=!none;q('.shop-sheet').hidden=none;q('.back-shelf').hidden=none;
      q('.shop-wallet strong').textContent=fmt(s.chips[0]);
      q('.next-match').hidden=!game.shopOpen;
      if(none)return;
      const key=selectedItem===keyIndex,qty=key?(s.roomEscape?1:0):s.inventory[selectedItem],limit=key?1:cap;
      const price=key?HoldemGame.ROOM_KEY.price:game.itemPrice(selectedItem),sold=qty>=limit;
      if(previousSelection!==selectedItem){
        q('.detail-art').innerHTML=sprite(art[selectedItem]);
        q('h2').textContent=names[selectedItem]+(key?' · ROOM KEY':'');
        q('.description').textContent=descriptions[selectedItem];previousSelection=selectedItem;
      }
      q('.price').textContent=fmt(price)+' 칩';q('.qty-title').textContent=key?'주문':'보유';
      q('.qty').textContent=qty+' / '+limit;
      const reason=sold?(key?'배송이 완료되었습니다.':'최대 수량을 보유하고 있습니다.'):!game.shopOpen?'대결 종료 후 구매 가능':s.chips[0]<price?'구매하려면 '+fmt(price-s.chips[0])+'칩이 더 필요합니다.':'구매 가능';
      q('.shop-condition').textContent=reason;
      buy.disabled=sold||!game.shopOpen||s.chips[0]<price;
      buy.textContent=sold?'Sold Out':fmt(price)+' 칩 구매';
      delete buy.dataset.buy;delete buy.dataset.order;
      if(key)buy.dataset.order=HoldemGame.ROOM_KEY.id;else buy.dataset.buy=selectedItem;
      use.hidden=key;
      if(!key){
        use.disabled=s.phase!=='betting'||s.turn!==0||!!s.pending||settings.paused||qty===0||s.itemUsed[selectedItem];
        use.textContent=s.itemUsed[selectedItem]?'이번 라운드 사용 완료':'사용';use.dataset.use=selectedItem;
      }else delete use.dataset.use;
    }
    buy.onclick=()=>{
      if(buy.disabled)return;
      if(buy.dataset.order){
        if(orderRoomKey()){w.shopCat.purchase();react(true);}
        return;
      }
      execute(()=>{game.buy(selectedItem);react(true);notify('아이템을 구매했습니다.')},w.shopCat.purchase);
    };
    use.onclick=()=>{if(!use.disabled&&!use.hidden)useInventoryItem(selectedItem)};
    return update;
  }
  return {mount,itemIcon:index=>sprite(art[index],'inventory-icon')};
})();

