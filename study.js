const hour=document.querySelector('#hour');
if(hour){
 const values=[[4.36554, 3.80069, 8.16623], [3.85572, 3.80069, 7.65641], [3.57646, 3.80069, 7.37715], [3.40895, 3.80069, 7.20964], [3.31808, 3.80069, 7.11877], [3.29679, 3.80069, 7.09748], [3.30981, 3.80069, 7.1105], [3.38537, 3.80069, 7.18606], [3.53715, 3.80069, 7.33784], [3.71661, 3.80069, 7.5173], [3.89607, 3.80069, 7.69676], [4.06169, 3.80069, 7.86238], [4.22067, 3.80069, 8.02136], [4.35903, 3.80069, 8.15972], [4.41437, 3.80069, 8.21506], [4.37286, 3.80069, 8.17355], [4.27601, 3.80069, 8.0767], [11.00558, 5.15069, 16.15627], [13.60924, 6.50069, 20.10993], [13.71017, 6.50069, 20.21086], [13.72646, 6.50069, 20.22715], [13.70042, 6.50069, 20.20111], [13.67397, 6.50069, 20.17466], [9.97872, 5.15069, 15.12941]];
 hour.oninput=()=>{
  const i=Number(hour.value),[s,l,total]=values[i];
  const label=String(i).padStart(2,'0')+':00 · '+total.toFixed(2)+' kW';
  document.querySelector('#peak').textContent=label;
  hour.setAttribute('aria-valuetext',label);
  document.querySelector('#split').textContent=s.toFixed(2)+' kW sensible · '+l.toFixed(2)+' kW latent';
  const point=document.querySelector('#point');
  point.setAttribute('cx',16+i*18);point.setAttribute('cy',165-7*total);
 };
 hour.oninput();
}
