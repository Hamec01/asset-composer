// Read-only connected-component inspection. Never rewrites source artwork.
// Usage: node inspect-atlas-alpha.cjs <png> <sharp-module-path>
const sharp=require(process.argv[3]||'sharp');
(async()=>{
  const {data,info}=await sharp(process.argv[2]).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h}=info,seen=new Uint8Array(w*h),queue=new Int32Array(w*h),regions=[];
  for(let seed=0;seed<w*h;seed++){
    if(seen[seed]||data[seed*4+3]<40)continue;
    let count=0,l=w,t=h,r=0,b=0,head=0,tail=1;queue[0]=seed;seen[seed]=1;
    while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);count++;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
      for(const v of [x>0?n-1:-1,x<w-1?n+1:-1,y>0?n-w:-1,y<h-1?n+w:-1])if(v>=0&&!seen[v]&&data[v*4+3]>=40){seen[v]=1;queue[tail++]=v;}
    }
    if(count>1000)regions.push({pixels:count,rect:[l,t,r-l+1,b-t+1]});
  }
  console.log(JSON.stringify({width:w,height:h,regions},null,2));
})();
