import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';
import {hienChieuCao} from '../lib/format';
import {useAuth} from '../context/AuthContext';
import {chuanHoaViTri,maViTri,VI_TRI} from '../constants/viTri';

const VT=VI_TRI.map(v=>v.ten);
const BUCKET='player-photos';
const MAX_SOURCE_IMAGE_SIZE=50*1024*1024;
const MAX_STORED_IMAGE_SIZE=20*1024*1024;
const IMAGE_EXTENSION=/\.(jpe?g|png|webp|gif|bmp|avif)$/i;
const rong=()=>({ho_ten:'',so_ao:'',vi_tri:'Tiền vệ trung tâm',anh_url:'',loai_thanh_vien:'cau_thu',chieu_cao:'',can_nang:''});

function taiAnh(file){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),image=new Image();
  image.onload=()=>{URL.revokeObjectURL(url);resolve(image)};
  image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Trình duyệt không đọc được ảnh này. Nếu ảnh tải từ Drive có đuôi .CR2, hãy chuyển hoặc xuất ảnh sang JPG/PNG rồi tải lên lại.'))};
  image.src=url;
 });
}

async function toiUuAnh(file){
 let bitmap,loiBitmap;
 if(typeof createImageBitmap==='function'){
  try{bitmap=await createImageBitmap(file)}catch(error){loiBitmap=error}
 }
 let image=bitmap;
 if(!image){
  try{image=await taiAnh(file)}catch(error){
   if(loiBitmap)throw new Error(`${error.message} (${loiBitmap.message})`);
   throw error;
  }
 }
 const scale=Math.min(1,1600/Math.max(image.width,image.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(image.width*scale));
 canvas.height=Math.max(1,Math.round(image.height*scale));
 const context=canvas.getContext('2d');
 if(!context){bitmap?.close();throw new Error('Không thể xử lý ảnh trên trình duyệt này.')}
 context.drawImage(image,0,0,canvas.width,canvas.height);
 bitmap?.close();
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Không thể nén ảnh.')),'image/jpeg',0.82));
}

function docAnh(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error||new Error('Không thể đọc ảnh.'));
  reader.readAsDataURL(blob);
 });
}

export default function CauThu(){
 const {laAdmin}=useAuth();
 const [ds,setDs]=useState([]),[q,setQ]=useState(''),[vt,setVt]=useState(''),[f,setF]=useState(null),[anh,setAnh]=useState(null),[xemAnh,setXemAnh]=useState(''),[chiTiet,setChiTiet]=useState(null),[loi,setLoi]=useState(''),[dangLuu,setDangLuu]=useState(false);
 const tai=async()=>{const {data,error}=await supabase.from('v_thong_ke_cau_thu').select('player_id,ho_ten,so_ao,vi_tri,anh_url,chieu_cao,can_nang,so_tran,ban_thang,loai_thanh_vien').order('so_ao');if(error)setLoi(`Không tải được danh sách thành viên: ${error.message}${error.message.includes('loai_thanh_vien')?' Hãy chạy migration 014_loai_thanh_vien_co_vu.sql trong Supabase SQL Editor.':''}`);else setDs(data||[])};
 useEffect(()=>{tai()},[]);
 useEffect(()=>{if(!anh){setXemAnh(f?.anh_url||'');return}const url=URL.createObjectURL(anh);setXemAnh(url);return()=>URL.revokeObjectURL(url)},[anh,f?.anh_url]);

 function moThem(){setLoi('');setF(rong());setAnh(null);window.scrollTo({top:0,behavior:'smooth'})}
 function moSua(c){setLoi('');setChiTiet(null);setF({id:c.player_id,ho_ten:c.ho_ten,so_ao:c.so_ao??'',vi_tri:chuanHoaViTri(c.vi_tri)||'Tiền vệ trung tâm',anh_url:c.anh_url||'',loai_thanh_vien:c.loai_thanh_vien||'cau_thu',chieu_cao:c.chieu_cao??'',can_nang:c.can_nang??''});setAnh(null);window.scrollTo({top:0,behavior:'smooth'})}
 async function luu(e){
  e.preventDefault();if(!f)return;setLoi('');
  if(anh&&anh.size>MAX_SOURCE_IMAGE_SIZE){setLoi('Ảnh gốc không được lớn hơn 50 MB. Hãy giảm dung lượng ảnh rồi tải lên lại.');return}
  if(anh&&!(anh.type.startsWith('image/')||IMAGE_EXTENSION.test(anh.name))){setLoi('Vui lòng chọn ảnh JPG, PNG, WebP hoặc định dạng ảnh phổ biến khác. Ảnh RAW như .CR2 cần chuyển sang JPG/PNG trước.');return}
  setDangLuu(true);let duongDan='',daTaiLen=false;
  try{
   let anhUrl=f.anh_url||null;
   if(anh){
    const anhDaNen=await toiUuAnh(anh);
    if(anhDaNen.size>MAX_STORED_IMAGE_SIZE)throw new Error('Ảnh sau khi nén vẫn lớn hơn 20 MB. Hãy chọn ảnh khác hoặc giảm kích thước ảnh gốc.');
    duongDan=`players/${crypto.randomUUID()}.jpg`;
    const {error}=await supabase.storage.from(BUCKET).upload(duongDan,anhDaNen,{cacheControl:'3600',upsert:false,contentType:'image/jpeg'});
    if(error?.message?.toLowerCase().includes('bucket not found')){
     duongDan='';
     anhUrl=await docAnh(anhDaNen);
    }else if(error)throw new Error(`Không tải được ảnh lên kho Supabase: ${error.message}. Kiểm tra quyền quản trị và chạy migration 005 trong thư mục supabase.`);
    else{
     daTaiLen=true;
     anhUrl=supabase.storage.from(BUCKET).getPublicUrl(duongDan).data.publicUrl;
    }
   }
   const laCauThu=f.loai_thanh_vien==='cau_thu';
   const chieuCao=f.chieu_cao!==''&&f.chieu_cao!==null?+f.chieu_cao:null;
   const canNang=f.can_nang!==''&&f.can_nang!==null?+f.can_nang:null;
   if(chieuCao!==null&&(chieuCao<50||chieuCao>250))throw new Error('Chiều cao phải từ 50 đến 250 cm.');
   if(canNang!==null&&(canNang<20||canNang>300))throw new Error('Cân nặng phải từ 20 đến 300 kg.');
   const banGhi={ho_ten:f.ho_ten.trim(),so_ao:f.so_ao!==''&&f.so_ao!==null?+f.so_ao:null,vi_tri:laCauThu?f.vi_tri:null,anh_url:anhUrl,loai_thanh_vien:f.loai_thanh_vien,chieu_cao:chieuCao,can_nang:canNang};
   const ketQua=f.id
    ?await supabase.from('players').update(banGhi).eq('id',f.id).select('id').maybeSingle()
    :await supabase.from('players').insert(banGhi).select('id').single();
   if(ketQua.error?.constraint==='players_vi_tri_check')throw new Error('Cơ sở dữ liệu chưa cho phép vị trí mới. Hãy chạy supabase/009_sua_vi_tri_va_xoa_mua_giai.sql trong Supabase SQL Editor rồi thử lại.');
   if(ketQua.error?.message?.includes('loai_thanh_vien'))throw new Error('Cơ sở dữ liệu chưa có loại thành viên. Hãy chạy supabase/014_loai_thanh_vien_co_vu.sql trong Supabase SQL Editor rồi thử lại.');
   if(ketQua.error)throw ketQua.error;
   if(!ketQua.data)throw new Error('Không có thành viên nào được cập nhật. Hãy đăng nhập bằng tài khoản quản trị rồi thử lại.');
   setF(null);setAnh(null);await tai();
  }catch(error){
   let thongBao='Không lưu được thành viên: '+error.message;
   if(daTaiLen){const {error:xoaLoi}=await supabase.storage.from(BUCKET).remove([duongDan]);if(xoaLoi)thongBao+='; đồng thời không xóa được ảnh tạm: '+xoaLoi.message}
   setLoi(thongBao);
  }finally{setDangLuu(false)}
 }
 async function xoa(c){if(!confirm(`Xóa thành viên ${c.ho_ten}?`))return;const {error}=await supabase.from('players').delete().eq('id',c.player_id);
  if(error)setLoi(error.code==='23503'?'Thành viên đã có lịch sử thi đấu nên không thể xóa.':'Không xóa được: '+error.message);else tai()}
 const loc=ds.filter(c=>c.ho_ten.toLowerCase().includes(q.toLowerCase())&&(!vt||(vt==='cau_thu'||vt==='co_vu'?c.loai_thanh_vien===vt:c.vi_tri===vt)))
  .slice().sort((a,b)=>{
   const aoA=a.so_ao!==null&&a.so_ao!==''?Number(a.so_ao):Infinity;
   const aoB=b.so_ao!==null&&b.so_ao!==''?Number(b.so_ao):Infinity;
   return aoA-aoB||a.ho_ten.localeCompare(b.ho_ten);
  });
 return <div className="page"><h1>Thành viên đội bóng</h1>
  <div className="hang"><input placeholder="Tìm kiếm thành viên" value={q} onChange={e=>setQ(e.target.value)}/><select value={vt} onChange={e=>setVt(e.target.value)}><option value="">Tất cả thành viên</option><option value="cau_thu">Cầu thủ</option><option value="co_vu">Cổ động viên</option><optgroup label="Lọc theo vị trí">{VT.map(v=><option key={v} value={v}>{v}</option>)}</optgroup></select>{laAdmin&&!f&&<button type="button" onClick={moThem}>Thêm thành viên</button>}</div>
  {f&&<form className="the player-form" onSubmit={luu}>
   <b className="vang">{f.id?'Chỉnh sửa thành viên':'Thêm thành viên'}</b>
   <div className="hang"><input placeholder="Họ và tên" value={f.ho_ten} onChange={e=>setF({...f,ho_ten:e.target.value})} autoFocus required/><select value={f.loai_thanh_vien} onChange={e=>setF({...f,loai_thanh_vien:e.target.value})}><option value="cau_thu">Cầu thủ</option><option value="co_vu">Cổ động viên</option></select><input type="number" placeholder="Số áo" style={{width:110}} value={f.so_ao} onChange={e=>setF({...f,so_ao:e.target.value})}/>{f.loai_thanh_vien==='cau_thu'&&<select value={f.vi_tri} onChange={e=>setF({...f,vi_tri:e.target.value})}>{VI_TRI.map(v=><option key={v.ten} value={v.ten}>{v.ma} · {v.ten}</option>)}</select>}<input type="number" min="50" max="250" step="0.1" placeholder="Chiều cao (cm)" value={f.chieu_cao} onChange={e=>setF({...f,chieu_cao:e.target.value})}/><input type="number" min="20" max="300" step="0.1" placeholder="Cân nặng (kg)" value={f.can_nang} onChange={e=>setF({...f,can_nang:e.target.value})}/></div>
   <label className="photo-upload">Ảnh thành viên (ảnh gốc tối đa 50 MB; ảnh sẽ được nén trước khi tải lên; ảnh RAW .CR2 cần chuyển sang JPG/PNG)<input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif" onChange={e=>setAnh(e.target.files?.[0]||null)}/></label>
   {xemAnh&&<img className="player-form-preview" src={xemAnh} alt="Xem trước ảnh thành viên"/>}
   <div className="hang"><button disabled={dangLuu}>{dangLuu?'Đang lưu...':'Lưu thành viên'}</button><button type="button" className="phu" onClick={()=>{setF(null);setAnh(null)}}>Hủy</button></div>
  </form>}
  {loi&&<div className="loi">{loi}</div>}
  <div className="grid player-grid">{loc.map(c=><div className="the player-card" key={c.player_id}>
   <button type="button" className="player-card-photo-button" aria-label={`Xem thông tin ${c.ho_ten}`} onClick={()=>setChiTiet(c)}>{c.anh_url?<img src={c.anh_url} className="player-card-photo" alt={`Ảnh ${c.ho_ten}`}/>:<div className="player-card-photo player-card-placeholder">{c.ho_ten[0]}</div>}</button>
   <div className="cauthu"><div style={{flex:1}}><b>{c.ho_ten}</b><div className="nhan">Số áo {c.so_ao??'–'} · {c.loai_thanh_vien==='co_vu'?<span className="badge">Cổ động viên</span>:<span className="badge" title={c.vi_tri}>{maViTri(c.vi_tri)||c.vi_tri} · {c.vi_tri}</span>}</div></div></div>
   <div className="player-card-stats"><span style={c.loai_thanh_vien==='co_vu'&&!c.ban_thang?{gridColumn:'1 / -1'}:{}}>Số trận có mặt <b>{c.so_tran}</b></span>{(c.loai_thanh_vien!=='co_vu'||c.ban_thang>0)&&<span>Bàn thắng <b className="vang">{c.ban_thang}</b></span>}</div>
   {laAdmin&&<div className="hang" style={{margin:'12px 0 0'}}><button type="button" className="phu" onClick={()=>moSua(c)}>Chỉnh sửa</button><button type="button" className="nguy" onClick={()=>xoa(c)}>Xóa</button></div>}</div>)}
   {!loc.length&&<div className="nhan">Chưa có thành viên nào.</div>}</div>
  {chiTiet&&<div className="player-detail-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setChiTiet(null)}}><section className="player-detail-modal" role="dialog" aria-modal="true" aria-label={`Thông tin ${chiTiet.ho_ten}`}><button type="button" className="player-detail-close" aria-label="Đóng" onClick={()=>setChiTiet(null)}>×</button>{chiTiet.anh_url?<img src={chiTiet.anh_url} alt={`Ảnh ${chiTiet.ho_ten}`}/>:<div className="player-detail-placeholder">{chiTiet.ho_ten[0]}</div>}<div className="player-detail-content"><span className="badge">{chiTiet.loai_thanh_vien==='co_vu'?'Cổ động viên':'Cầu thủ'}</span><h2>{chiTiet.ho_ten}</h2><p>{chiTiet.loai_thanh_vien==='co_vu'?'Thành viên cổ động viên':`${maViTri(chiTiet.vi_tri)||''} · ${chiTiet.vi_tri||'Chưa rõ vị trí'}`}</p><div className="player-detail-stats"><div><small>Số áo</small><b>{chiTiet.so_ao??'–'}</b></div><div><small>Chiều cao</small><b>{hienChieuCao(chiTiet.chieu_cao)}</b></div><div><small>Cân nặng</small><b>{chiTiet.can_nang!=null?`${chiTiet.can_nang} kg`:'—'}</b></div><div><small>Số trận</small><b>{chiTiet.so_tran||0}</b></div><div><small>Bàn thắng</small><b>{chiTiet.ban_thang||0}</b></div></div></div></section></div>}
 </div>
}
