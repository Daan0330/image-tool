(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const els = {
    fileInput:$("fileInput"),dropzone:$("dropzone"),editor:$("editor"),preview:$("preview"),
    fileName:$("fileName"),originalMeta:$("originalMeta"),removeBtn:$("removeBtn"),selectedFiles:$("selectedFiles"),
    format:$("format"),quality:$("quality"),qualityValue:$("qualityValue"),
    qualitySetting:$("qualitySetting"),resizeEnabled:$("resizeEnabled"),resizeOptions:$("resizeOptions"),
    resizeWidth:$("resizeWidth"),resizeHeight:$("resizeHeight"),keepRatio:$("keepRatio"),fitMode:$("fitMode"),targetEnabled:$("targetEnabled"),
    targetInputWrap:$("targetInputWrap"),targetKB:$("targetKB"),
    compressBtn:$("compressBtn"),targetResizeEnabled:$("targetResizeEnabled"),status:$("status"),result:$("result"),
    beforeSize:$("beforeSize"),afterSize:$("afterSize"),savedSize:$("savedSize"),
    resultDetail:$("resultDetail"),downloadBtn:$("downloadBtn"),downloadAllBtn:$("downloadAllBtn")
  };
  let sourceFiles=[], sourceBitmaps=[], previewURL=null, outputs=[];
  const formatBytes=n=>n<1024?`${n} B`:n<1024*1024?`${(n/1024).toFixed(1)} KB`:`${(n/1024/1024).toFixed(2)} MB`;
  const dimensions=(w,h)=>`${w.toLocaleString()} × ${h.toLocaleString()} px`;
  function clearOutputs(){outputs.forEach(x=>URL.revokeObjectURL(x.url));outputs=[];els.result.classList.add("hidden");}
  function reset(){
    sourceFiles=[];sourceBitmaps.forEach(b=>b.close?.());sourceBitmaps=[];
    if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;clearOutputs();
    els.fileInput.value="";els.selectedFiles.innerHTML="";els.editor.classList.add("hidden");els.status.textContent="";
  }
  async function loadFiles(fileList){
    const files=Array.from(fileList||[]);
    if(!files.length)return;
    const valid=files.filter(f=>f.type.startsWith("image/")&&f.size<=80*1024*1024);
    if(!valid.length){alert("請選擇有效圖片，且每張圖片不得超過 80 MB。");return;}
    if(valid.length!==files.length)alert("部分檔案不是支援的圖片，或超過單張 80 MB 上限，已略過。");
    try{
      const bitmaps=[];
      for(const file of valid)bitmaps.push(await createImageBitmap(file));
      sourceBitmaps.forEach(b=>b.close?.());sourceBitmaps=bitmaps;sourceFiles=valid;clearOutputs();
      if(previewURL)URL.revokeObjectURL(previewURL);
      previewURL=URL.createObjectURL(valid[0]);els.preview.src=previewURL;
      els.fileName.textContent=valid.length===1?valid[0].name:`${valid.length} 張圖片已選取`;
      const total=valid.reduce((s,f)=>s+f.size,0);
      els.originalMeta.textContent=valid.length===1?`${dimensions(bitmaps[0].width,bitmaps[0].height)} · ${formatBytes(valid[0].size)}`:`共 ${valid.length} 張 · 總大小 ${formatBytes(total)} · 首張 ${dimensions(bitmaps[0].width,bitmaps[0].height)}`;
      els.resizeWidth.value=bitmaps[0].width;els.resizeHeight.value=bitmaps[0].height;
      els.editor.classList.remove("hidden");els.status.textContent="";
    }catch(e){alert("無法讀取其中一張圖片，請確認檔案未損毀或改用 JPG、PNG、WebP。");}
  }
  function canvasBlob(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("圖片輸出失敗")),type,quality));}
  function makeCanvas(bitmap,width,height){
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(width));canvas.height=Math.max(1,Math.round(height));
    const ctx=canvas.getContext("2d",{alpha:true});ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    if(els.format.value==="image/jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);}
    const cw=canvas.width,ch=canvas.height,sw=bitmap.width,sh=bitmap.height,mode=els.fitMode.value;
    if(mode==="cover"||mode==="contain"){const s=mode==="cover"?Math.max(cw/sw,ch/sh):Math.min(cw/sw,ch/sh);const dw=sw*s,dh=sh*s;ctx.drawImage(bitmap,(cw-dw)/2,(ch-dh)/2,dw,dh);}
    else ctx.drawImage(bitmap,0,0,cw,ch);
    return canvas;
  }
  async function encode(bitmap,width,height,quality){
    const canvas=makeCanvas(bitmap,width,height);const blob=await canvasBlob(canvas,els.format.value,quality);
    return {blob,width:canvas.width,height:canvas.height};
  }
  async function findBestAtScale(bitmap,width,height,target){
    let lo=.1,hi=1,best=null;
    for(let i=0;i<9;i++){const q=(lo+hi)/2,candidate=await encode(bitmap,width,height,q);if(candidate.blob.size<=target){best=candidate;lo=q;}else hi=q;}
    if(!best)best=await encode(bitmap,width,height,.1);return best;
  }
  function getOutputDimensions(bitmap){
    if(!els.resizeEnabled.checked)return {width:bitmap.width,height:bitmap.height};
    let width=Math.max(1,Math.min(20000,Math.round(Number(els.resizeWidth.value)||bitmap.width)));
    let height=Math.max(1,Math.min(20000,Math.round(Number(els.resizeHeight.value)||bitmap.height)));
    if(els.keepRatio.checked)height=Math.max(1,Math.round(width*bitmap.height/bitmap.width));
    return {width,height};
  }
  function syncDimensionFromWidth(){if(sourceBitmaps.length&&els.keepRatio.checked){const b=sourceBitmaps[0],w=Math.max(1,Number(els.resizeWidth.value)||b.width);els.resizeHeight.value=Math.round(w*b.height/b.width);}}
  function syncDimensionFromHeight(){if(sourceBitmaps.length&&els.keepRatio.checked){const b=sourceBitmaps[0],h=Math.max(1,Number(els.resizeHeight.value)||b.height);els.resizeWidth.value=Math.round(h*b.width/b.height);}}
  function syncResizeControls(){els.resizeOptions.classList.toggle("hidden",!els.resizeEnabled.checked);els.targetResizeEnabled.closest("label")?.classList.toggle("hidden",els.resizeEnabled.checked);}
  function safeBase(name){return name.replace(/\.[^.]+$/,"").replace(/[\\/:*?"<>|]/g,"_")||"image";}
  async function compress(){
    if(!sourceFiles.length)return;
    clearOutputs();els.compressBtn.disabled=true;els.status.textContent=`正在處理 ${sourceFiles.length} 張圖片…`;
    try{
      const type=els.format.value,targetMode=els.targetEnabled.checked&&type!=="image/png";
      const target=Math.max(1,Number(els.targetKB.value)||500)*1024,quality=Number(els.quality.value)/100;
      for(let i=0;i<sourceFiles.length;i++){
        const file=sourceFiles[i],bitmap=sourceBitmaps[i],dim=getOutputDimensions(bitmap);let result;
        if(targetMode){
          result=await findBestAtScale(bitmap,dim.width,dim.height,target);
          if(result.blob.size>target&&!els.resizeEnabled.checked&&els.targetResizeEnabled.checked){
            let scale=.9;
            while(scale>=.2){result=await findBestAtScale(bitmap,Math.max(1,Math.round(dim.width*scale)),Math.max(1,Math.round(dim.height*scale)),target);if(result.blob.size<=target)break;scale-=.1;}
          }
        }else result=await encode(bitmap,dim.width,dim.height,type==="image/png"?undefined:quality);
        const ext=result.blob.type==="image/jpeg"?"jpg":result.blob.type==="image/png"?"png":"webp";
        outputs.push({blob:result.blob,url:URL.createObjectURL(result.blob),name:`${safeBase(file.name)}-compressed.${ext}`,originalSize:file.size,width:result.width,height:result.height});
        els.status.textContent=`處理中… ${i+1}/${sourceFiles.length}`;
      }
      const before=sourceFiles.reduce((s,f)=>s+f.size,0),after=outputs.reduce((s,o)=>s+o.blob.size,0),delta=before-after;
      els.beforeSize.textContent=formatBytes(before);els.afterSize.textContent=formatBytes(after);
      els.savedSize.textContent=delta>=0?`${(delta/before*100).toFixed(1)}%`:`增加 ${(Math.abs(delta)/before*100).toFixed(1)}%`;
      els.resultDetail.textContent=outputs.length===1?`輸出尺寸：${dimensions(outputs[0].width,outputs[0].height)} · 格式：${type.split("/")[1].toUpperCase()}`:`完成 ${outputs.length} 張圖片 · 所有圖片套用相同輸出設定。每張輸出尺寸依指定尺寸設定及各自原始比例計算。`;
      const single=outputs.length===1;els.downloadBtn.classList.toggle("hidden",!single);els.downloadAllBtn.classList.toggle("hidden",single);
      if(single){els.downloadBtn.href=outputs[0].url;els.downloadBtn.download=outputs[0].name;}
      els.result.classList.remove("hidden");els.status.textContent=`處理完成，共 ${outputs.length} 張。圖片沒有離開你的裝置。`;
    }catch(e){els.status.textContent="處理失敗："+(e.message||"請改用較小的圖片再試一次。");}
    finally{els.compressBtn.disabled=false;}
  }
  // Build a dependency-free ZIP archive using uncompressed entries.
  function crc32(bytes){
    let crc=0xffffffff;
    for(let i=0;i<bytes.length;i++){
      crc^=bytes[i];
      for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    return (crc^0xffffffff)>>>0;
  }
  window.makeZip = async function makeZip(items){
    if(!Array.isArray(items)||!items.length)throw new Error("沒有可打包的圖片。");
    const encoder=new TextEncoder(),localParts=[],centralParts=[];
    let offset=0;
    const usedNames=new Map();
    const u16=(view,pos,value)=>view.setUint16(pos,value,true);
    const u32=(view,pos,value)=>view.setUint32(pos,value>>>0,true);
    for(const item of items){
      const bytes=new Uint8Array(await item.blob.arrayBuffer());
      const base=item.name||"image";
      const count=(usedNames.get(base)||0)+1;usedNames.set(base,count);
      const dot=base.lastIndexOf("."),name=count===1?base:(dot>0?base.slice(0,dot)+"-"+count+base.slice(dot):base+"-"+count);
      const nameBytes=encoder.encode(name),crc=crc32(bytes);
      if(nameBytes.length>65535)throw new Error("檔名過長，無法打包。");
      const local=new Uint8Array(30+nameBytes.length),lv=new DataView(local.buffer);
      u32(lv,0,0x04034b50);u16(lv,4,20);u16(lv,6,0x0800);u16(lv,8,0);
      u16(lv,10,0);u16(lv,12,0);u32(lv,14,crc);u32(lv,18,bytes.length);u32(lv,22,bytes.length);
      u16(lv,26,nameBytes.length);u16(lv,28,0);local.set(nameBytes,30);
      localParts.push(local,bytes);
      const central=new Uint8Array(46+nameBytes.length),cv=new DataView(central.buffer);
      u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u16(cv,8,0x0800);u16(cv,10,0);
      u16(cv,12,0);u16(cv,14,0);u32(cv,16,crc);u32(cv,20,bytes.length);u32(cv,24,bytes.length);
      u16(cv,28,nameBytes.length);u16(cv,30,0);u16(cv,32,0);u16(cv,34,0);u16(cv,36,0);u32(cv,38,0);u32(cv,42,offset);
      central.set(nameBytes,46);centralParts.push(central);
      offset+=local.length+bytes.length;
      if(offset>0xffffffff)throw new Error("檔案總大小超過 ZIP 格式支援範圍。");
    }
    const centralSize=centralParts.reduce((sum,part)=>sum+part.length,0);
    const end=new Uint8Array(22),ev=new DataView(end.buffer);
    u32(ev,0,0x06054b50);u16(ev,4,0);u16(ev,6,0);u16(ev,8,items.length);u16(ev,10,items.length);
    u32(ev,12,centralSize);u32(ev,16,offset);u16(ev,20,0);
    return new Blob([...localParts,...centralParts,end],{type:"application/zip"});
  }
  els.fileInput.addEventListener("change",e=>loadFiles(e.target.files));
  els.removeBtn.addEventListener("click",reset);
  els.quality.addEventListener("input",()=>els.qualityValue.textContent=`${els.quality.value}%`);
  els.resizeEnabled.addEventListener("change",syncResizeControls);
  els.resizeWidth.addEventListener("input",syncDimensionFromWidth);els.resizeHeight.addEventListener("input",syncDimensionFromHeight);
  els.keepRatio.addEventListener("change",()=>{if(els.keepRatio.checked)syncDimensionFromWidth();});
  els.format.addEventListener("change",()=>{const png=els.format.value==="image/png";els.qualitySetting.classList.toggle("hidden",png);if(png){els.targetEnabled.checked=false;els.targetInputWrap.classList.add("hidden");}});
  els.targetEnabled.addEventListener("change",()=>{els.targetInputWrap.classList.toggle("hidden",!els.targetEnabled.checked);if(els.targetEnabled.checked&&els.format.value==="image/png"){els.format.value="image/webp";els.qualitySetting.classList.remove("hidden");}});
  els.compressBtn.addEventListener("click",compress);
  els.downloadAllBtn.addEventListener("click",async()=>{
    if(!outputs.length)return;
    els.downloadAllBtn.disabled=true;els.downloadAllBtn.textContent="正在打包 ZIP…";
    try{
      const zip=await window.makeZip(outputs),url=URL.createObjectURL(zip),a=document.createElement("a");
      a.href=url;a.download="image-toolbox-results.zip";document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(e){els.status.textContent="打包失敗："+(e.message||"請稍後再試。");}
    finally{els.downloadAllBtn.disabled=false;els.downloadAllBtn.textContent="下載全部圖片（ZIP）";}
  });
  ["dragenter","dragover"].forEach(evt=>els.dropzone.addEventListener(evt,e=>{e.preventDefault();els.dropzone.classList.add("drag");}));
  ["dragleave","drop"].forEach(evt=>els.dropzone.addEventListener(evt,e=>{e.preventDefault();els.dropzone.classList.remove("drag");}));
  els.dropzone.addEventListener("drop",e=>loadFiles(e.dataTransfer.files));
  window.addEventListener("beforeunload",()=>{if(previewURL)URL.revokeObjectURL(previewURL);outputs.forEach(o=>URL.revokeObjectURL(o.url));});
  syncResizeControls();
})();