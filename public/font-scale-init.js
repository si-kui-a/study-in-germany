// Applies the saved font scale before first paint. External file because the CSP (script-src 'self') blocks inline scripts.
try{var f=parseFloat(localStorage.getItem('sig:font-scale'));if(f>=85&&f<=150&&f!==100)document.documentElement.style.fontSize=f+'%'}catch(e){}
