import {useEffect,useMemo,useState} from 'react';
import {supabase} from '../lib/supabase';
import {hienChieuCao} from '../lib/format';

export default function BangXepHang(){
 const [ds,setDs]=useState([]),[tongSoTran,setTongSoTran]=useState(0),[loi,setLoi]=useState('');
 const [chiTiet,setChiTiet]=useState(null);
 useEffect(()=>{
  let dangHien=true;
  async function tai(){
   const [cauThu,tranDau]=await Promise.all([
    supabase.from('v_thong_ke_cau_thu').select('*').eq('dang_hoat_dong',true),
    supabase.from('v_buoi_bong').select('match_id',{count:'exact',head:true}).eq('trang_thai','da_thi_dau')
   ]);
   if(!dangHien)return;
   const loiTai=[];
   if(cauThu.error)loiTai.push(`thành tích cá nhân: ${cauThu.error.message}`);
   if(tranDau.error)loiTai.push(`tổng số trận: ${tranDau.error.message}`);
   setLoi(loiTai.length?`Không tải được ${loiTai.join('; ')}.${cauThu.error?.message.includes('loai_thanh_vien')?' Hãy chạy migration 014_loai_thanh_vien_co_vu.sql trong Supabase SQL Editor.':''}`:'');
   setDs(cauThu.data||[]);
   setTongSoTran(tranDau.count||0);
  }
  tai();
  window.addEventListener('doi-bong:stats-updated',tai);
  return()=>{dangHien=false;window.removeEventListener('doi-bong:stats-updated',tai)};
 },[]);
 const xepHang=useMemo(()=>ds.slice().sort((a,b)=>
  (Number(b.ban_thang)||0)-(Number(a.ban_thang)||0)||(Number(b.so_tran)||0)-(Number(a.so_tran)||0)||(a.ho_ten||'').localeCompare(b.ho_ten||'')
 ),[ds]);

 return <div className="page">
  <h1>Thành tích cá nhân</h1>
  {loi&&<div className="loi">{loi}</div>}
  <div className="personal-ranking-summary">Tổng số trận đấu: <b>{tongSoTran}</b></div>
  <section className="the personal-ranking">
   <div className="personal-ranking-title"><span>Xếp hạng</span><span>Tên thành viên</span><span>Số trận có mặt</span><span>Bàn thắng</span></div>
   <div className="personal-ranking-list">
    {xepHang.map((c,i)=><button type="button" className={`personal-ranking-row${i===0?' is-top':''}`} key={c.player_id} onClick={()=>setChiTiet(c)} aria-label={`Xem thông tin cá nhân ${c.ho_ten}`}>
     <span className={`personal-ranking-number${i<3?` top-${i+1}`:''}`}>{i+1}</span>
     <span className="personal-ranking-player">
      {c.anh_url?<img src={c.anh_url} alt="" loading="lazy"/>:<span className="personal-ranking-avatar">{c.ho_ten?.[0]||'?'}</span>}
      <b>{c.ho_ten}</b>
     </span>
     <b className="personal-ranking-stat">{c.so_tran}</b>
     <b className="personal-ranking-stat goals">{c.ban_thang}</b>
    </button>)}
    {!xepHang.length&&!loi&&<div className="personal-ranking-empty">Chưa có dữ liệu thành tích.</div>}
   </div>
  </section>
  {chiTiet&&<div className="player-detail-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setChiTiet(null)}}><section className="player-detail-modal" role="dialog" aria-modal="true" aria-label={`Thông tin cá nhân ${chiTiet.ho_ten}`}><button type="button" className="player-detail-close" aria-label="Đóng" onClick={()=>setChiTiet(null)}>×</button>{chiTiet.anh_url?<img src={chiTiet.anh_url} alt={`Ảnh ${chiTiet.ho_ten}`}/>:<div className="player-detail-placeholder">{chiTiet.ho_ten?.[0]||'?'}</div>}<div className="player-detail-content"><span className="badge">{chiTiet.loai_thanh_vien==='co_vu'?'Cổ động viên':'Cầu thủ'}</span><h2>{chiTiet.ho_ten}</h2><p>{chiTiet.loai_thanh_vien==='co_vu'?'Thành viên cổ động viên':`${chiTiet.vi_tri||'Chưa rõ vị trí'}`}</p><div className="player-detail-stats"><div><small>Số áo</small><b>{chiTiet.so_ao??'–'}</b></div><div><small>Chiều cao</small><b>{hienChieuCao(chiTiet.chieu_cao)}</b></div><div><small>Cân nặng</small><b>{chiTiet.can_nang!=null?`${chiTiet.can_nang} kg`:'—'}</b></div><div><small>Số trận có mặt</small><b>{chiTiet.so_tran||0}</b></div><div><small>Bàn thắng</small><b>{chiTiet.ban_thang||0}</b></div></div></div></section></div>}
 </div>;
}
