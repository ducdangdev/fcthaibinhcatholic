export function hienChieuCao(chieuCaoCm){
 return chieuCaoCm==null?'—':`${(Number(chieuCaoCm)/100).toFixed(2)} m`;
}
