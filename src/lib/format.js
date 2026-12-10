export function hienChieuCao(chieuCaoCm){
 if(chieuCaoCm==null)return '—';
 const chieuCao=Math.round(Number(chieuCaoCm)*10)/10;
 const met=Math.floor(chieuCao/100);
 const cm=chieuCao-met*100;
 const cmHienThi=Number.isInteger(cm)?String(cm):cm.toFixed(1);
 return `${met}m${cmHienThi.padStart(2,'0')}`;
}
