(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const els = {
    fileInput:$("fileInput"),dropzone:$("dropzone"),editor:$("editor"),preview:$("preview"),
    fileName:$("fileName"),originalMeta:$("originalMeta"),removeBtn:$("removeBtn"),
    format:$("format"),quality:$("quality"),qualityValue:$("qualityValue"),
    qualitySetting:$("qualitySetting"),targetEnabled:$("targetEnabled"),
    targetInputWrap:$("targetInputWrap"),targetKB:$("targetKB"),resizeEnabled:$("resizeEnabled"),
    compressBtn:$("compressBtn"),status:$("status"),result:$("result"),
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
      els.editor.classList.remove("hidden");
      els.status.textContent="";
    } catch(e) { alert("無法讀取這張圖片，請確認檔案未損毀或改用 JPG、PNG、WebP。"); }
  }
  function canvasBlob(canvas,type,quality){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("圖片輸出失敗")),type,quality));
  }
  function makeCanvas(bitmap,scale){
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext("2d",{alpha:true});
    if(els.format.value==="image/jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);}
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas;
  }
  async function encode(scale,quality){
    const canvas=makeCanvas(sourceBitmap,scale);
    const blob=await canvasBlob(canvas,els.format.value,quality);
    return {blob,width:canvas.width,height:canvas.height};
  }
  async function findBestAtScale(scale,target){
    let lo=0.1,hi=1,best=null;
    for(let i=0;i<9;i++){
      const q=(lo+hi)/2, candidate=await encode(scale,q);
      if(candidate.blob.size<=target){best=candidate;lo=q;} else hi=q;
    }
    if(!best) best=await encode(scale,0.1);
    return best;
  }
  async function compress(){
    if(!sourceFile || !sourceBitmap) return;
    clearOutput(); els.compressBtn.disabled=true; els.status.textContent="正在本機處理圖片…";
    try{
      const type=els.format.value;
      const targetMode=els.targetEnabled.checked && type!=="image/png";
      const target=Math.max(1,Number(els.targetKB.value)||500)*1024;
      const quality=Number(els.quality.value)/100;
      let result;
      if(targetMode){
        result=await findBestAtScale(1,target);
        if(result.blob.size>target && els.resizeEnabled.checked){
          let scale=0.9;
          while(scale>=0.2){
            result=await findBestAtScale(scale,target);
            if(result.blob.size<=target) break;
            scale-=0.1;
          }
        }
      } else result=await encode(1,type==="image/png"?undefined:quality);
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
})();