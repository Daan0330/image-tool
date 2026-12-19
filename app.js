(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const els = {
    fileInput:$("fileInput"),dropzone:$("dropzone"),editor:$("editor"),preview:$("preview"),
    fileName:$("fileName"),originalMeta:$("originalMeta"),removeBtn:$("removeBtn"),
    format:$("format"),quality:$("quality"),qualityValue:$("qualityValue"),
    qualitySetting:$("qualitySetting"),resizeEnabled:$("resizeEnabled"),resizeOptions:$("resizeOptions"),resizeWidth:$("resizeWidth"),resizeHeight:$("resizeHeight"),keepRatio:$("keepRatio"),onlyShrink:$("onlyShrink"),fitMode:$("fitMode"),targetEnabled:$("targetEnabled"),
    targetInputWrap:$("targetInputWrap"),targetKB:$("targetKB"),
    compressBtn:$("compressBtn"),targetResizeEnabled:$("targetResizeEnabled"),status:$("status"),result:$("result"),
    beforeSize:$("beforeSize"),afterSize:$("afterSize"),savedSize:$("savedSize"),
    resultDetail:$("resultDetail"),downloadBtn:$("downloadBtn")
  };
  let sourceFile=null, sourceBitmap=null, previewURL=null, outputURL=null, outputBlob=null;

  const formatBytes = n => n < 1024 ? `${n} B` : n < 1024*1024 ? `${(n/1024).toFixed(1)} KB` : `${(n/1024/1024).toFixed(2)} MB`;
  const dimensions = (w,h) => `${w.toLocaleString()} × ${h.toLocaleString()} px`;
  function clearOutput(){
    if(outputURL) URL.revokeObjectURL(outputURL);
    outputURL=null; outputBlob=null; els.result.classList.add("hidden");
  }
  function reset(){
    sourceFile=null;
    if(sourceBitmap && sourceBitmap.close) sourceBitmap.close();
    sourceBitmap=null;
    if(previewURL) URL.revokeObjectURL(previewURL);
    previewURL=null; clearOutput();
    els.fileInput.value=""; els.editor.classList.add("hidden"); els.status.textContent="";
  }
  async function loadFile(file){
    if(!file) return;
    if(!file.type.startsWith("image/")) { alert("請選擇圖片檔案。"); return; }
    if(file.size > 80*1024*1024) { alert("目前單張圖片上限為 80 MB，避免手機記憶體不足。"); return; }
    try {
      if(sourceBitmap && sourceBitmap.close) sourceBitmap.close();
      sourceFile=file;
      sourceBitmap=await createImageBitmap(file);
      clearOutput();
      if(previewURL) URL.revokeObjectURL(previewURL);
      previewURL=URL.createObjectURL(file);
      els.preview.src=previewURL;
      els.fileName.textContent=file.name;
      els.originalMeta.textContent=`${dimensions(sourceBitmap.width,sourceBitmap.height)} · ${formatBytes(file.size)}`;
      els.resizeWidth.value=sourceBitmap.width; els.resizeHeight.value=sourceBitmap.height;
      els.editor.classList.remove("hidden");
      els.status.textContent="";
    } catch(e) { alert("無法讀取這張圖片，請確認檔案未損毀或改用 JPG、PNG、WebP。"); }
  }
  function canvasBlob(canvas,type,quality){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("圖片輸出失敗")),type,quality));
  }
  function makeCanvas(bitmap,width,height){
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(width));
    canvas.height=Math.max(1,Math.round(height));
    const ctx=canvas.getContext("2d",{alpha:true});
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";
    if(els.format.value==="image/jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);}
    const cw=canvas.width, ch=canvas.height, sw=bitmap.width, sh=bitmap.height, mode=els.fitMode.value;
    if(mode==="cover"||mode==="contain"){
      // cover: scale to fill and crop the overflow; contain: scale to fit and leave empty margins.
      const s=mode==="cover"?Math.max(cw/sw,ch/sh):Math.min(cw/sw,ch/sh);
      const dw=sw*s, dh=sh*s;
      ctx.drawImage(bitmap,(cw-dw)/2,(ch-dh)/2,dw,dh);
    } else ctx.drawImage(bitmap,0,0,cw,ch);
    return canvas;
  }
  async function encode(width,height,quality){
    const canvas=makeCanvas(sourceBitmap,width,height);
    const blob=await canvasBlob(canvas,els.format.value,quality);
    return {blob,width:canvas.width,height:canvas.height};
  }
  async function findBestAtScale(width,height,target){
    let lo=0.1,hi=1,best=null;
    for(let i=0;i<9;i++){
      const q=(lo+hi)/2, candidate=await encode(width,height,q);
      if(candidate.blob.size<=target){best=candidate;lo=q;} else hi=q;
    }
    if(!best) best=await encode(width,height,0.1);
    return best;
  }
  function getOutputDimensions(){
    const originalW=sourceBitmap.width, originalH=sourceBitmap.height;
    if(!els.resizeEnabled.checked) return {width:originalW,height:originalH};
    let width=Math.max(1,Math.round(Number(els.resizeWidth.value)||originalW));
    let height=Math.max(1,Math.round(Number(els.resizeHeight.value)||originalH));
    if(els.keepRatio.checked){
      const ratio=originalW/originalH;
      // Width is the controlling value; height is recalculated from the original ratio.
      height=Math.max(1,Math.round(width/ratio));
      els.resizeHeight.value=height;
    }
    if(els.onlyShrink.checked){
      width=Math.min(width,originalW);
      height=Math.min(height,originalH);
    }
    return {width,height};
  }
  function syncDimensionFromWidth(){
    if(!sourceBitmap || !els.keepRatio.checked) return;
    const width=Math.max(1,Number(els.resizeWidth.value)||sourceBitmap.width);
    els.resizeHeight.value=Math.max(1,Math.round(width*sourceBitmap.height/sourceBitmap.width));
  }
  function syncDimensionFromHeight(){
    if(!sourceBitmap || !els.keepRatio.checked) return;
    const height=Math.max(1,Number(els.resizeHeight.value)||sourceBitmap.height);
    els.resizeWidth.value=Math.max(1,Math.round(height*sourceBitmap.width/sourceBitmap.height));
  }
  // When an exact pixel size is requested, never shrink the image further to hit a KB target.
  function syncShrinkOption(){
    const fixed=els.resizeEnabled.checked;
    const line=els.targetResizeEnabled.closest("label");
    if(line) line.classList.toggle("hidden",fixed);
    els.targetResizeEnabled.checked=!fixed;
  }
  async function compress(){
    if(!sourceFile || !sourceBitmap) return;
    clearOutput(); els.compressBtn.disabled=true; els.status.textContent="正在本機處理圖片…";
    try{
      const type=els.format.value;
      const targetMode=els.targetEnabled.checked && type!=="image/png";
      const target=Math.max(1,Number(els.targetKB.value)||500)*1024;
      const quality=Number(els.quality.value)/100;
      const outDim=getOutputDimensions();
      let result;
      if(targetMode){
        result=await findBestAtScale(outDim.width,outDim.height,target);
        if(result.blob.size>target && els.targetResizeEnabled.checked && !els.resizeEnabled.checked){
          let scale=0.9;
          while(scale>=0.2){
            result=await findBestAtScale(Math.max(1,Math.round(outDim.width*scale)),Math.max(1,Math.round(outDim.height*scale)),target);
            if(result.blob.size<=target) break;
            scale-=0.1;
          }
        }
      } else result=await encode(outDim.width,outDim.height,type==="image/png"?undefined:quality);
      outputBlob=result.blob;
      outputURL=URL.createObjectURL(outputBlob);
      const ext=outputBlob.type==="image/jpeg"?"jpg":outputBlob.type==="image/png"?"png":"webp";
      const base=sourceFile.name.replace(/\.[^.]+$/,"")||"image";
      els.downloadBtn.href=outputURL; els.downloadBtn.download=`${base}-compressed.${ext}`;
      els.beforeSize.textContent=formatBytes(sourceFile.size);
      els.afterSize.textContent=formatBytes(outputBlob.size);
      const delta=sourceFile.size-outputBlob.size;
      els.savedSize.textContent=delta>=0?`${(delta/sourceFile.size*100).toFixed(1)}%`:`增加 ${(Math.abs(delta)/sourceFile.size*100).toFixed(1)}%`;
      els.resultDetail.textContent=`輸出尺寸：${dimensions(result.width,result.height)} · 格式：${ext.toUpperCase()}`+
        (targetMode?(outputBlob.size<=target?" · 已符合目標大小":" · 在目前設定下仍無法達到目標大小"):"")+
        (type==="image/png"?" · PNG 為無損輸出，品質滑桿不適用。":"");
      els.result.classList.remove("hidden"); els.status.textContent="處理完成。圖片沒有離開你的裝置。";
    }catch(e){els.status.textContent="處理失敗："+(e.message||"請改用較小的圖片再試一次。");}
    finally{els.compressBtn.disabled=false;}
  }
  els.fileInput.addEventListener("change",e=>loadFile(e.target.files[0]));
  els.removeBtn.addEventListener("click",reset);
  els.quality.addEventListener("input",()=>els.qualityValue.textContent=`${els.quality.value}%`);
  els.resizeEnabled.addEventListener("change",()=>{
    els.resizeOptions.classList.toggle("hidden",!els.resizeEnabled.checked);
    if(els.resizeEnabled.checked && sourceBitmap && (!els.resizeWidth.value || !els.resizeHeight.value)){
      els.resizeWidth.value=sourceBitmap.width;
      els.resizeHeight.value=sourceBitmap.height;
    }
    syncShrinkOption();
  });
  els.resizeWidth.addEventListener("input",syncDimensionFromWidth);
  els.resizeHeight.addEventListener("input",syncDimensionFromHeight);
  els.keepRatio.addEventListener("change",()=>{if(els.keepRatio.checked)syncDimensionFromWidth();});
  els.format.addEventListener("change",()=>{
    const png=els.format.value==="image/png";
    els.qualitySetting.classList.toggle("hidden",png);
    if(png){els.targetEnabled.checked=false;els.targetInputWrap.classList.add("hidden");}
  });
  els.targetEnabled.addEventListener("change",()=>{
    els.targetInputWrap.classList.toggle("hidden",!els.targetEnabled.checked);
    if(els.targetEnabled.checked && els.format.value==="image/png"){
      els.format.value="image/webp"; els.qualitySetting.classList.remove("hidden");
    }
  });
  els.compressBtn.addEventListener("click",compress);
  ["dragenter","dragover"].forEach(evt=>els.dropzone.addEventListener(evt,e=>{e.preventDefault();els.dropzone.classList.add("drag");}));
  ["dragleave","drop"].forEach(evt=>els.dropzone.addEventListener(evt,e=>{e.preventDefault();els.dropzone.classList.remove("drag");}));
  els.dropzone.addEventListener("drop",e=>loadFile(e.dataTransfer.files[0]));
  window.addEventListener("beforeunload",()=>{if(previewURL)URL.revokeObjectURL(previewURL);if(outputURL)URL.revokeObjectURL(outputURL);});
  syncShrinkOption();
})();
