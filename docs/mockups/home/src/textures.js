function makeTextures(T) {
  let seed = 130;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function paint(w,h,draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  function gradient(ctx, h, colors) {
    const g = ctx.createLinearGradient(0,0,0,h);
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function grain(ctx, w, h, n) {
    const pixels = ctx.getImageData(0,0,w,h);
    for(let i=0;i<pixels.data.length;i+=4) {
      const d = (rand()-.5)*n;
      for(let j=0;j<3;j++) pixels.data[i+j]+=d;
    }
    ctx.putImageData(pixels,0,0);
  }

  // The top faces of the floor and rug share the same world-space contact shadows.
  function occlusion(ctx, width, depth, x, z, size) {
    ctx.save();
    ctx.scale(size/width,size/depth);
    ctx.translate(width/2-x,depth/2-z);
    function shade(cx,cz,w,d,opacity,angle=0) {
      ctx.save();
      ctx.translate(cx,cz);
      ctx.rotate(angle);
      ctx.scale(w/2,d/2);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(21,9,5,'+opacity+')');
      g.addColorStop(.53,'rgba(26,10,4,'+opacity*.74+')');
      g.addColorStop(1,'rgba(32,12,4,0)');
      ctx.fillStyle=g;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    shade(-1.87,-.15,2.1,4.65,.83);
    shade(-1.87,-.15,1.5,3.85,.94);
    shade(.26,1.57,1.95,1.64,.85,.45);
    shade(.26,1.57,1.49,1.32,.9,.45);
    shade(0,-.14,1.8,1.86,.56);
    shade(0,-.14,1.14,1.12,.84);
    shade(2.3,-.15,1.55,4.52,.91);
    shade(2.3,-.15,1.04,3.82,.95);
    shade(1.94,1.965,1.24,1.24,.89);
    shade(-1.94,1.91,1.04,1.04,.94);
    shade(-2.1,-2.11,1.54,1.65,.93);
    shade(-1.73,1.61,1.9,1.9,.5);
    ctx.restore();
  }

  const wood = paint(1024,1024,(c,w,h)=>{
    c.fillStyle='#6b4730';
    c.fillRect(0,0,w,h);
    for(let row=0;row<26;row++){
      const y=row*h/26;
      for(let x=-rand()*300; x<w;){
        const len=240+rand()*280;
        c.fillStyle='hsl('+(25+rand()*4)+' 41% '+(46+rand()*9)+'%)';
        c.fillRect(x,y,len-1.2,h/26-1.6);
        for(let j=0;j<38;j++){
          const v=y+rand()*h/26;
          c.strokeStyle=rand()>.55?'#52260820':'#ffd8a11b';
          c.lineWidth=.6+rand()*1.6;
          c.beginPath();
          c.moveTo(x,v);
          c.bezierCurveTo(x+len*.4,v-4,x+len*.7,v+rand()*8,x+len,v);
          c.stroke();
        }
        x+=len;
      }
    }
    const edge=c.createLinearGradient(0,0,0,100);
    edge.addColorStop(0,'#240f06b8');edge.addColorStop(1,'#240f0600');
    c.fillStyle=edge;
    c.fillRect(0,0,w,h);
    c.translate(w,0); c.rotate(Math.PI/2); c.fillRect(0,0,w,h);
    c.resetTransform();
    occlusion(c,5.2,5.3,0,0,w);
    grain(c,w,h,10);
  });

  const rug = paint(512,512,(c,w,h)=>{
    c.fillStyle='#d0bda4';c.fillRect(0,0,w,h);
    for(let i=0;i<7;i++){
      c.beginPath();c.arc(455,470,133+i*15,0,Math.PI*2);
      c.strokeStyle='#aa8d73';c.lineWidth=4;c.stroke();
    }
    c.fillStyle='#c1a68a';
    c.beginPath();c.arc(40,24,176,0,Math.PI*2);c.fill();
    c.lineWidth=3;c.strokeStyle='#f9e3c6';
    c.strokeRect(11,10,490,492);
    c.lineWidth=2;c.strokeStyle='#aa907a';
    c.strokeRect(17,16,478,480);
    occlusion(c,2.97,3.08,-.08,-.08,w);
    grain(c,w,h,48);
  });

  // A city at sunset in the glazing, and a separate blue mountain landscape on TV.
  function landscape(movie) {
    return paint(768,512,(c,w,h)=>{
      c.fillStyle=gradient(c,h,movie?
        ['#08174b','#075c9f','#63e4ff','#cdefff','#197aa5','#111e47']:
        ['#34336b','#886aa2','#ec9992','#ffca87','#83566e','#302640']);
      c.fillRect(0,0,w,h);
      const sx=movie?467:304, sy=movie?187:273;
      const halo=c.createRadialGradient(sx,sy,32,sx,sy,222);
      halo.addColorStop(0,movie?'#c2faffce':'#ffdd9fde'); halo.addColorStop(1,'#ffffff00');
      c.fillStyle=halo;c.fillRect(0,0,w,h);
      c.fillStyle=movie?'#f4ffff':'#fff6cd';
      c.beginPath(); c.arc(sx,sy,movie?61:34,0,7);c.fill();
      for(let i=0;i<90;i++){
        c.fillStyle='#ffe8dc25';
        c.fillRect(rand()*w,rand()*h*.64,rand()*130,rand()*3);
      }
      for(let j=0;j<4;j++){
        c.beginPath();c.moveTo(0,h);
        for(let x=0;x<=w+8;x+=8){
          c.lineTo(x,312+j*38+Math.sin(x/61+j*3)*25+Math.sin(x/29-j)*9-rand()*10-
            (movie?Math.abs(x-395)*.34:0));
        }
        c.lineTo(w,h);c.closePath();
        c.fillStyle=(movie?['#3981b4','#1f6199','#113563','#08163a']:
          ['#bc7d84','#865c7e','#473d61','#28263e'])[j];c.fill();
      }
      if(movie) {
        c.fillStyle=gradient(c,512,['#060e47','#72f5ff','#0d386b']);
        c.beginPath();c.moveTo(376,385);c.lineTo(560,385);c.lineTo(690,512);c.lineTo(138,512);c.fill();
        for(let i=0;i<80;i++){c.fillStyle='#dcffff8a';c.fillRect(418+rand()*60,386+rand()*126,rand()*50,2)}
      } else {
        for(let j=0;j<2;j++) for(let x=0;x<w;){
          const y=384+74*j-rand()*100, b=18+rand()*43;
          c.fillStyle=j?'#211f37':'#3a334f';
          c.fillRect(x,y,b,h-y);
          for(let i=x+5;i<x+b-3;i+=8) for(let k=y+6;k<h;k+=10)
            if(rand()>.56){c.fillStyle=rand()>.44?'#ffd799':'#ee9980';c.fillRect(i,k,4,5)}
          x+=b+rand()*6;
        }
      }
      grain(c,w,h,6);
    });
  }

  const sky=landscape(false), film=landscape(true);
  const reflection=paint(256,128,(c,w,h)=>{
    c.fillStyle=gradient(c,h,['#13101a','#24202a','#07080d']);c.fillRect(0,0,w,h);
    c.fillStyle='#b8b5d81a';
    c.transform(1,0,-.45,1,0,0);
    c.fillRect(46,0,48,h);c.fillRect(98,0,13,h);
  });

  // Emissive light bouncing around the perimeter of the display on the TV wall.
  const backlight=paint(512,256,(c,w,h)=>{
    c.fillStyle='black';c.fillRect(0,0,w,h);
    for(const blur of [60,30,12]){
      c.shadowBlur=blur;c.shadowColor='#ffb04e';
      c.fillStyle='#ffcd75';
      c.fillRect(170,95,144,72);
    }
  });
  const plaster=paint(512,256,(c,w,h)=>{
    c.fillStyle=gradient(c,h,['#b9a8a3','#fff9f5','#ffffff','#fffbf1','#998681']);
    c.fillRect(0,0,w,h);
    const edge=c.createLinearGradient(0,0,w,0);
    edge.addColorStop(0,'#422b20a6');
    edge.addColorStop(.13,'#58413100');
    edge.addColorStop(.73,'#50332a00');
    edge.addColorStop(.79,'#29150b77');
    c.fillStyle=edge;
    c.fillRect(0,0,w,h);
    c.shadowBlur=14;
    c.shadowColor='#2a160dbb';
    c.fillStyle='#694b41';
    c.fillRect(33,66,68,93);
    c.fillRect(169,96,142,72);
    c.fillRect(112,218,258,25);
    grain(c,w,h,9);
  });
  // A softly feathered projection of the window. The edges are cropped by
  // the moving panels in world space, so the mullions stay put during a drag.
  const sunlight=paint(512,768,(c,w,h)=>{
    c.fillStyle=gradient(c,h,['#ffe1ad','#ffc278','#f79949b0','#e8753012','#e8753000']);
    c.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-out';
    for (const x of [164,348]) {
      const bar=c.createLinearGradient(x-11,0,x+11,0);
      bar.addColorStop(0,'#0000');
      bar.addColorStop(.43,'#000e');
      bar.addColorStop(.57,'#000e');
      bar.addColorStop(1,'#0000');
      c.fillStyle=bar;c.fillRect(x-11,0,22,h);
    }
    // Occlusion beneath the pedestal and along the far side of the rug.
    c.save();
    c.translate(217,395);c.scale(114,143);
    const shade=c.createRadialGradient(0,0,.4,0,0,1);
    shade.addColorStop(0,'#000');shade.addColorStop(1,'#0000');
    c.fillStyle=shade;c.fillRect(-1,-1,2,2);
    c.restore();
  });
  const glow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    ['#ffffffff','#ffffff88','#ffffff25','#ffffff08','#ffffff00'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const upholstery=paint(128,128,(c,w,h)=>{
    c.fillStyle='#faf9f7';c.fillRect(0,0,w,h);
    const g=c.createRadialGradient(64,64,27,64,64,87);
    g.addColorStop(0,'#39292200');g.addColorStop(1,'#3929223f');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    grain(c,w,h,32);
  });
  const veneer=paint(256,128,(c,w,h)=>{
    c.fillStyle='#fcf9f3';c.fillRect(0,0,w,h);
    for(let i=0;i<96;i++) {
      const y=rand()*h;
      c.strokeStyle='rgba(96,54,30,'+rand()*.18+')';
      c.lineWidth=.5+rand()*2;
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(64,y+3,157,y-7,w,y+2);
      c.stroke();
    }
  });
  return { paint, grain, gradient, wood, rug, sky, film, reflection, glow, backlight, sunlight, plaster, upholstery, veneer };
}
