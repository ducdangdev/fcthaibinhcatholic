import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,BarChart3,CalendarDays,Clock,MapPin,Medal,Star,Trophy,Users} from 'lucide-react';
import {supabase,ngay} from '../lib/supabase';
import Hero from '../components/Hero';
import CupIcon from '../components/CupIcon';
import {DOI} from '../constants/doiBong';
import {maViTri} from '../constants/viTri';
import {hienDiaDiem,tachDiaDiem} from '../lib/diaDiem';
import {hienChieuCao} from '../lib/format';

const BANNER_TRAN_MAC_DINH={ganNhat:'/san-van-tran-gan-nhat.jpg',sapToi:'/san-van-tran-sap-toi.jpg'};
const CACHE_BANNER='doi-bong.banner-tran';

function layBannerDaLuu(){
 try{
  const saved=JSON.parse(localStorage.getItem(CACHE_BANNER)||'{}');
  return {
   ganNhat:typeof saved.ganNhat==='string'&&saved.ganNhat?saved.ganNhat:'',
   sapToi:typeof saved.sapToi==='string'&&saved.sapToi?saved.sapToi:''
  };
 }catch{return {ganNhat:'',sapToi:''}};
}

function luuBannerDaLuu(banners){
 try{localStorage.setItem(CACHE_BANNER,JSON.stringify(banners))}catch{}
}

function taiAnhBanner(url,fallback){
 return new Promise(resolve=>{
  const anh=new Image();
  anh.onload=()=>resolve(url);
  anh.onerror=()=>resolve(fallback);
  anh.src=url;
 });
}

function layGioTran(tr){
 return tr?.gio_thi_dau||tr?.gio_bat_dau||tr?.thoi_gian_bat_dau||'';
}

function hienGio24(value){
 const match=value?.match(/(\d{1,2}):(\d{2})/);
 if(!match)return '';
 return `${String(Number(match[1])).padStart(2,'0')}:${match[2]}`;
}

function layThoiGianBatDau(tr){
 if(!tr?.ngay_thi_dau)return null;
 const gio=layGioTran(tr).match(/(\d{1,2}):(\d{2})/);
 const time=gio?`${gio[1].padStart(2,'0')}:${gio[2]}:00`: '00:00:00';
 return new Date(`${tr.ngay_thi_dau}T${time}+07:00`);
}

function layThoiGianKetThuc(tr){
 const batDau=layThoiGianBatDau(tr);
 const thoiLuong=Number(tr?.thoi_luong_tran);
 if(!batDau||Number.isNaN(batDau.getTime())||![1,1.5,2].includes(thoiLuong))return null;
 return new Date(batDau.getTime()+thoiLuong*60*60*1000);
}

function layTrangThaiTheoThoiGian(tr){
 const batDau=layThoiGianBatDau(tr);
 if(!batDau||Number.isNaN(batDau.getTime()))return tr?.trang_thai||'chua_thi_dau';
 const now=Date.now();
 const ketThuc=layThoiGianKetThuc(tr);
 if(tr?.trang_thai_thu_cong==='da_thi_dau')return 'da_thi_dau';
 if(tr?.trang_thai_thu_cong==='dang_thi_dau'){
  if(ketThuc&&now>=ketThuc.getTime())return 'da_thi_dau';
  return 'dang_thi_dau';
 }
 if(tr?.trang_thai_thu_cong==='chua_thi_dau'&&now<batDau.getTime())return 'chua_thi_dau';
 if(now>=batDau.getTime()&&(ketThuc?now>=ketThuc.getTime():tr?.trang_thai==='da_thi_dau'))return 'da_thi_dau';
 if(now>=batDau.getTime())return 'dang_thi_dau';
 return 'chua_thi_dau';
}

function DongHoDemNguoc({tr}){
 const [conLai,setConLai]=useState(0);
 const [cheDo,setCheDo]=useState('upcoming');

 useEffect(()=>{
  const capNhat=()=>{
   const batDau=layThoiGianBatDau(tr);
   if(!batDau||Number.isNaN(batDau.getTime())){
    setConLai(0);
    const status=tr?.trang_thai_thu_cong||tr?.trang_thai;
    setCheDo(status==='da_thi_dau'?'ended':status==='dang_thi_dau'?'live':'upcoming');
    return;
   }
   const now=Date.now();
   const soGiay=Math.max(0,Math.floor((batDau.getTime()-now)/1000));
   const ketThuc=layThoiGianKetThuc(tr);
   if(ketThuc&&now>=ketThuc.getTime()){setConLai(0);setCheDo('ended');return}
   if(tr?.trang_thai_thu_cong==='da_thi_dau'||(now>=batDau.getTime()&&!ketThuc&&tr?.trang_thai==='da_thi_dau')){
    setConLai(0);setCheDo('ended');return;
   }
   setConLai(soGiay);
   if(tr?.trang_thai_thu_cong==='dang_thi_dau'){setCheDo('live');return}
   if(tr?.trang_thai_thu_cong==='chua_thi_dau' && now<batDau.getTime()){setCheDo('upcoming');return}
   setCheDo(now>=batDau.getTime()?'live':'upcoming');
  };
  capNhat();
  const interval=setInterval(capNhat,1000);
  return()=>clearInterval(interval);
 },[tr?.match_id,tr?.ngay_thi_dau,layGioTran(tr),tr?.thoi_luong_tran,tr?.trang_thai,tr?.trang_thai_thu_cong]);

 const soNgay=Math.floor(conLai/86400);
 const gio=Math.floor((conLai%86400)/3600);
 const phut=Math.floor((conLai%3600)/60);
 const giay=conLai%60;
 return <div className={`match-countdown-wrap is-${cheDo}`}>
  <div className="match-countdown-date"><span>{ngay(tr.ngay_thi_dau)}</span></div>
  {cheDo==='ended'?<div className="match-countdown-status ended">Đã kết thúc</div>:cheDo==='live'?<div className="match-countdown-status live">Đang diễn ra</div>:<>
  <div className="match-countdown" aria-label={`Còn ${soNgay} ngày ${gio} giờ ${phut} phút ${giay} giây`}>
   {[['Ngày',soNgay],['Giờ',gio],['Phút',phut],['Giây',giay]].map(([label,value])=><span className="countdown-box" key={label}><b>{String(value).padStart(2,'0')}</b><small>{label}</small></span>)}
  </div>
  <div className="match-countdown-status upcoming">Sắp diễn ra</div>
  </>}
 </div>;
}

function BuoiCard({buoi:tr,tuongLai=false,className='',banner=''}){
 const gioThiDau=layGioTran(tr);
 const diaDiem=tr?.dia_diem?tachDiaDiem(tr.dia_diem):{dia_diem:'',so_san:''};
 return <section className={`panel match-card ${className}`}>
  <div className="panel-title"><span><CalendarDays size={19}/>{tuongLai?'Trận tiếp theo':'Trận gần nhất'}</span><Link to="/tran-dau">{tuongLai?'Lịch thi đấu':'Chi tiết'} <ArrowRight size={14}/></Link></div>
  {banner&&<img className="match-banner-image" src={banner} alt="" aria-hidden="true"/>}
  {tr?<><div className={`session-feature${tuongLai?' is-upcoming':''}`}>
   <div className="session-team-mark"><img src="/logo.jpg" alt={DOI.ten}/><b>THÁI BÌNH</b></div>
   <div className={`session-feature-center${tuongLai?' is-upcoming':''}`}>{tuongLai?<DongHoDemNguoc tr={tr}/>:<>
     <strong><span>{tr.ban_thang}</span><i>–</i><span>{tr.ban_thua}</span></strong><span>KẾT QUẢ TRẬN ĐẤU</span>
   </>}</div>
   <div className="session-side-mark">{tr.logo_doi_thu_url?<img src={tr.logo_doi_thu_url} alt={tr.doi_thu}/>:<span className="opponent-fc">FC</span>}<b title={tr.doi_thu}>{tr.doi_thu?.toUpperCase()}</b></div>
  </div><div className={`session-meta${tuongLai?' has-location':''}`}>
   {tuongLai?<>{diaDiem.dia_diem&&<><span><MapPin size={14}/>{diaDiem.dia_diem}</span>{diaDiem.so_san&&<><i className="session-meta-divider" aria-hidden="true"/><span>Sân số {diaDiem.so_san}</span></>}</>}</>:<><span><CalendarDays size={14}/>{ngay(tr.ngay_thi_dau)}</span>{gioThiDau&&<><i className="session-meta-divider" aria-hidden="true"/><span><Clock size={14}/>{hienGio24(gioThiDau)}</span></>}</>}
  </div></>:<div className="session-empty">{tuongLai?'Chưa có trận đấu sắp tới':'Chưa có dữ liệu trận đấu'}</div>}
 </section>
}

export default function TongQuan(){
 const [buoi,setBuoi]=useState([]);
 const [ct,setCt]=useState([]);
 const [giai,setGiai]=useState([]);
 const [bannerTran,setBannerTran]=useState(()=>layBannerDaLuu());
 const [loi,setLoi]=useState('');
 const [chiTiet,setChiTiet]=useState(null);
 const [xemAnhDanhHieu,setXemAnhDanhHieu]=useState(false);

 useEffect(()=>{
  let dangHien=true;
  async function tai(){
   const [a,b,d,banners]=await Promise.all([
    supabase.from('v_buoi_bong').select('*').order('ngay_thi_dau',{ascending:false}),
    supabase.from('v_thong_ke_cau_thu').select('*').eq('dang_hoat_dong',true),
    supabase.from('awards').select('*,player:players(ho_ten,anh_url)').order('nam',{ascending:false}).order('id',{ascending:false}),
    supabase.from('site_settings').select('setting_key,setting_value').in('setting_key',['match_banner_recent','match_banner_upcoming'])
   ]);
   if(!dangHien)return;
   const errors=[a.error,b.error,d.error].filter(Boolean);
   if(errors.length){const canLoaiThanhVien=errors.some(error=>error.message.includes('loai_thanh_vien'));setLoi(`Không tải được dữ liệu: ${errors.map(error=>error.message).join('; ')}. ${canLoaiThanhVien?'Hãy chạy migration 014_loai_thanh_vien_co_vu.sql trong Supabase SQL Editor.':'Hãy kiểm tra Supabase và chạy migration 008_lich_thi_dau.sql.'}`)}
   if(banners.error)setLoi(`Không tải được ảnh banner trận đấu: ${banners.error.message}. Hãy chạy migration 013_quan_ly_banner_tran_dau.sql trong Supabase SQL Editor.`);
   setBuoi(a.data||[]);
   setCt(b.data||[]);
   setGiai(d.data||[]);
   if(!banners.error){
    const saved=Object.fromEntries((banners.data||[]).map(item=>[item.setting_key,item.setting_value]));
    const ganNhat=saved.match_banner_recent||BANNER_TRAN_MAC_DINH.ganNhat;
    const sapToi=saved.match_banner_upcoming||BANNER_TRAN_MAC_DINH.sapToi;
    Promise.all([
     taiAnhBanner(ganNhat,BANNER_TRAN_MAC_DINH.ganNhat),
     taiAnhBanner(sapToi,BANNER_TRAN_MAC_DINH.sapToi)
    ]).then(([anhGanNhat,anhSapToi])=>{
     if(dangHien){
      const bannersMoi={ganNhat:anhGanNhat,sapToi:anhSapToi};
      luuBannerDaLuu(bannersMoi);
      setBannerTran(bannersMoi);
     }
    });
   }
  }
  tai();
  window.addEventListener('doi-bong:stats-updated',tai);
  const interval=setInterval(tai,60000);
  return ()=>{dangHien=false;clearInterval(interval);window.removeEventListener('doi-bong:stats-updated',tai)};
 },[]);

 const buoiDaKetThuc=useMemo(()=>buoi.filter(t=>layTrangThaiTheoThoiGian(t)==='da_thi_dau'),[buoi]);
 const ganNhat=useMemo(()=>buoiDaKetThuc.slice().sort((a,b)=>{
  const thoiGianA=layThoiGianBatDau(a)?.getTime()||0;
  const thoiGianB=layThoiGianBatDau(b)?.getTime()||0;
  return thoiGianB-thoiGianA;
 })[0],[buoiDaKetThuc]);
 const sapToi=useMemo(()=>buoi.filter(t=>{
  const trangThai=layTrangThaiTheoThoiGian(t);
  return trangThai==='dang_thi_dau'||trangThai==='chua_thi_dau';
 }).sort((a,b)=>{
  const trangThaiA=layTrangThaiTheoThoiGian(a);
  const trangThaiB=layTrangThaiTheoThoiGian(b);
  if(trangThaiA!==trangThaiB)return trangThaiA==='dang_thi_dau'?-1:1;
  const thoiGianA=layThoiGianBatDau(a)?.getTime()||Number.MAX_SAFE_INTEGER;
  const thoiGianB=layThoiGianBatDau(b)?.getTime()||Number.MAX_SAFE_INTEGER;
  return thoiGianA-thoiGianB;
 })[0],[buoi]);
 const buoiMua=buoiDaKetThuc;
 const tongBanThang=buoiMua.reduce((sum,t)=>sum+(Number(t.ban_thang)||0),0);
 const soTranThangMua=buoiMua.filter(t=>Number(t.ban_thang)>Number(t.ban_thua)).length;
 const soTranHoaMua=buoiMua.filter(t=>Number(t.ban_thang)===Number(t.ban_thua)).length;
 const soTranThuaMua=buoiMua.filter(t=>Number(t.ban_thang)<Number(t.ban_thua)).length;
 const vuaPhat=ct.slice().sort((a,b)=>b.ban_thang-a.ban_thang)[0];
 const dsVuaPhat=vuaPhat?.ban_thang>0?ct.filter(c=>Number(c.ban_thang)===Number(vuaPhat.ban_thang)).sort((a,b)=>a.ho_ten.localeCompare(b.ho_ten)):[];
 const danhHieu=giai[0];
 const dsThanhTich=ct.slice().sort((a,b)=>(Number(b.ban_thang)||0)-(Number(a.ban_thang)||0)||(Number(b.so_tran)||0)-(Number(a.so_tran)||0)||(a.ho_ten||'').localeCompare(b.ho_ten||''));
 const dsThanhTichHienThi=dsThanhTich.slice(0,4);
 const dsNoiBat=ct.slice().sort((a,b)=>(Number(b.so_tran)||0)-(Number(a.so_tran)||0)||(Number(b.ban_thang)||0)-(Number(a.ban_thang)||0)||(a.ho_ten||'').localeCompare(b.ho_ten||'')).slice(0,3);

 return <div className="page dashboard">
  <Hero soTran={buoiDaKetThuc.length} banThang={buoiDaKetThuc.reduce((sum,t)=>sum+t.ban_thang,0)}/>
  <section className="panel team-info-card" aria-labelledby="team-info-title">
   <div className="team-info-logo-wrap"><img className="team-info-logo" src="/logo.jpg" alt={`Logo ${DOI.ten} ${DOI.tenPhu}`}/></div>
   <div className="team-info-details">
    <div className="team-info-heading"><CupIcon size={22}/><h2 id="team-info-title">Thông tin đội bóng</h2></div>
    <h3>{DOI.ten} {DOI.tenPhu}</h3>
    <div className="team-info-stats">
     <span><Users size={16}/>Số cầu thủ: <b>{ct.length}</b></span>
     <span><CalendarDays size={16}/>Số trận đã đấu: <b>{buoiDaKetThuc.length}</b></span>
     <span><Trophy size={16}/>Tổng số bàn thắng: <b>{buoiDaKetThuc.reduce((sum,t)=>sum+t.ban_thang,0)}</b></span>
    </div>
   </div>
  </section>
  {loi&&<div className="loi">{loi}</div>}
  <div className="dashboard-layout">
   <div className="dashboard-main">
    <div className="match-grid"><BuoiCard buoi={ganNhat} className="recent-match" banner={bannerTran.ganNhat}/><BuoiCard buoi={sapToi} tuongLai className="upcoming-match" banner={bannerTran.sapToi}/></div>
    <div className="lower-grid">
     <section className="panel season-card">
      <div className="panel-title"><span><BarChart3 size={19}/>Tổng kết mùa giải</span><span className="season-name">Toàn thời gian</span></div>
      <div className="season-summary">
       <div className="season-record-ring" role="img" aria-label={`${buoiMua.length} trận: ${soTranThangMua} thắng, ${soTranHoaMua} hòa, ${soTranThuaMua} thua`}>
        <svg className="season-record-chart" viewBox="0 0 120 120" aria-hidden="true">
         {buoiMua.length?(()=>{const circumference=2*Math.PI*50;let offset=0;return [[soTranThangMua,'#2e7d4f'],[soTranHoaMua,'#bec1c9'],[soTranThuaMua,'#c0392b']].filter(([count])=>count>0).map(([count,color])=>{const length=circumference*count/buoiMua.length;const dashoffset=-offset;offset+=length;return <circle key={color} cx="60" cy="60" r="50" fill="none" stroke={color} strokeWidth="12" strokeDasharray={`${length} ${circumference}`} strokeDashoffset={dashoffset}/>})})():<circle cx="60" cy="60" r="50" fill="none" stroke="#e8e9ed" strokeWidth="12"/>}
        </svg>
        <div><b>{buoiMua.length}</b><small>Trận đấu</small></div>
       </div>
       <div className="season-results">
        <div><i className="result-dot win"/>Thắng <b>{soTranThangMua}</b></div>
        <div><i className="result-dot draw"/>Hòa <b>{soTranHoaMua}</b></div>
        <div><i className="result-dot loss"/>Thua <b>{soTranThuaMua}</b></div>
        <div><i className="result-dot goals"/>Bàn thắng <b>{tongBanThang}</b></div>
       </div>
      </div>
      <div className="season-foot"><span><CalendarDays size={17}/><b>{buoiDaKetThuc.length}</b> trận đã đấu</span><span><Users size={17}/><b>{ct.length}</b> thành viên</span></div>
     </section>
     <section className="panel squad-card">
      <div className="panel-title"><span><Users size={19}/>Thành viên nổi bật</span><Link to="/cau-thu">Xem tất cả <ArrowRight size={14}/></Link></div>
      <div className="featured-players">{dsNoiBat.map(c=><button type="button" className="player-tile" onClick={()=>setChiTiet(c)} key={c.player_id}>
       <div className="player-photo">{c.anh_url?<img src={c.anh_url} alt={c.ho_ten}/>:<div className="player-initial">{c.ho_ten?.[0]}</div>}</div>
       <b>{c.ho_ten}</b><small>{c.vi_tri?`${maViTri(c.vi_tri)||''} · ${c.vi_tri}`:(c.loai_thanh_vien==='co_vu'?'Cổ động viên':'Thành viên')}</small><div className="player-stat"><Star size={13}/>{c.loai_thanh_vien==='co_vu'||!c.ban_thang?`${c.so_tran||0} trận`:`${c.ban_thang} bàn`}</div>
      </button>)}
      {!dsNoiBat.length&&<div className="empty-match">Chưa có dữ liệu thành viên</div>}</div>
     </section>
    </div>
   </div>
   <section className="panel ranking-card home-personal-ranking">
    <div className="panel-title"><span><CupIcon size={20}/>Thành tích cá nhân</span><Link to="/bang-xep-hang">Xem tất cả <ArrowRight size={14}/></Link></div>
    <div className="home-ranking-total">Tổng số trận đã đấu: <b>{buoiDaKetThuc.length}</b></div>
    <div className="home-ranking-table">
     <div className="home-ranking-head"><span>Xếp hạng</span><span>Tên thành viên</span><span>Số trận có mặt</span><span>Bàn thắng</span></div>
     {dsThanhTichHienThi.map((c,i)=><button type="button" className={`home-ranking-row home-ranking-row-button${i===0?' is-top':''}`} onClick={()=>setChiTiet(c)} key={c.player_id}>
      <span className={`home-ranking-number${i<3?` top-${i+1}`:''}`}>{i+1}</span>
      <span className="home-ranking-player">{c.anh_url?<img src={c.anh_url} alt="" loading="lazy"/>:<span className="home-ranking-avatar">{c.ho_ten?.[0]||'?'}</span>}<b>{c.ho_ten}</b></span>
      <b className="home-ranking-stat appearances" aria-label={`${c.so_tran} trận có mặt`}>{c.so_tran}</b><b className="home-ranking-stat goals">{c.ban_thang}</b>
     </button>)}
     {!dsThanhTich.length&&<div className="empty-match">Chưa có thống kê</div>}
    </div>
   </section>
   <aside className="dashboard-side">
    <section className="panel attendance-highlight">
     <div className="panel-title"><span><img className="top-scorer-shoe" src="/top-scorer-shoe-cutout.png" alt="" aria-hidden="true"/>Vua phá lưới</span><Link to="/bang-xep-hang">Thành tích <ArrowRight size={14}/></Link></div>
     {dsVuaPhat.length?<div className="attendance-highlight-list">{dsVuaPhat.map(c=><button type="button" className="attendance-highlight-body attendance-highlight-button" onClick={()=>setChiTiet(c)} aria-label={`Xem thông tin ${c.ho_ten}`} key={c.player_id}>
      {c.anh_url?<img src={c.anh_url} alt="" aria-hidden="true"/>:<span className="attendance-highlight-avatar" aria-hidden="true">{c.ho_ten?.[0]}</span>}
      <div><b>{c.ho_ten}</b><small>{c.ban_thang} bàn thắng</small></div>
     </button>)}</div>:<div className="empty-match">Chưa có dữ liệu bàn thắng.</div>}
    </section>
    <section className={`panel award-card${!danhHieu||danhHieu?.ten_giai==='Quả bóng vàng đội bóng'?' award-card-golden':''}`}>
     <div className="panel-title"><span><img className="award-heading-icon" src="/danh-hieu-tieu-bieu.png" alt="" aria-hidden="true"/>Danh hiệu tiêu biểu</span><Link to="/danh-hieu">Tất cả <ArrowRight size={14}/></Link></div>
     {danhHieu?<div className="award-detail"><div className={`award-icon${danhHieu.ten_giai==='Quả bóng vàng đội bóng'?' award-icon-photo':''}`}>{danhHieu.ten_giai==='Quả bóng vàng đội bóng'?<button type="button" className="award-photo-button" onClick={()=>setXemAnhDanhHieu(true)} aria-label="Phóng to ảnh Messi"><img src="/qua-bong-vang.png" alt="Messi hôn cúp vàng"/></button>:<Trophy size={38}/>}</div><button type="button" className="award-text-button" onClick={()=>setXemAnhDanhHieu(true)} aria-label={`Xem thông tin danh hiệu ${danhHieu.ten_giai}`}><b>{danhHieu.ten_giai}</b><small>{danhHieu.nam} · {danhHieu.player?.ho_ten||danhHieu.thanh_tich||danhHieu.player_id}</small></button></div>
     :<div className="award-detail"><div className="award-icon award-icon-photo"><button type="button" className="award-photo-button" onClick={()=>setXemAnhDanhHieu(true)} aria-label="Phóng to ảnh Messi"><img src="/qua-bong-vang.png" alt="Messi hôn cúp vàng"/></button></div><button type="button" className="award-text-button" onClick={()=>setXemAnhDanhHieu(true)} aria-label="Xem danh sách tiêu biểu"><b>Danh sách tiêu biểu</b><small>Danh sách cuối năm sẽ được cập nhật tại đây</small></button></div>}
    </section>
   </aside>
  </div>
  {chiTiet&&<div className="player-detail-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setChiTiet(null)}}><section className="player-detail-modal" role="dialog" aria-modal="true" aria-label={`Thông tin ${chiTiet.ho_ten}`}><button type="button" className="player-detail-close" aria-label="Đóng" onClick={()=>setChiTiet(null)}>×</button>{chiTiet.anh_url?<img src={chiTiet.anh_url} alt={`Ảnh ${chiTiet.ho_ten}`}/>:<div className="player-detail-placeholder">{chiTiet.ho_ten?.[0]}</div>}<div className="player-detail-content"><span className="badge">{chiTiet.loai_thanh_vien==='co_vu'?'Cổ động viên':'Cầu thủ'}</span><h2>{chiTiet.ho_ten}</h2><p>{chiTiet.loai_thanh_vien==='co_vu'?'Thành viên cổ động viên':`${maViTri(chiTiet.vi_tri)||''} · ${chiTiet.vi_tri||'Chưa rõ vị trí'}`}</p><div className="player-detail-stats"><div><small>Số áo</small><b>{chiTiet.so_ao??'–'}</b></div><div><small>Chiều cao</small><b>{hienChieuCao(chiTiet.chieu_cao)}</b></div><div><small>Cân nặng</small><b>{chiTiet.can_nang!=null?`${chiTiet.can_nang} kg`:'—'}</b></div><div><small>Số trận</small><b>{chiTiet.so_tran||0}</b></div><div><small>Bàn thắng</small><b>{chiTiet.ban_thang||0}</b></div></div></div></section></div>}
  {xemAnhDanhHieu&&<div className="player-detail-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setXemAnhDanhHieu(false)}}><section className="award-photo-viewer" role="dialog" aria-modal="true" aria-label="Danh sách tiêu biểu"><button type="button" className="player-detail-close" aria-label="Đóng ảnh" onClick={()=>setXemAnhDanhHieu(false)}>×</button><img src="/qua-bong-vang.png" alt="Messi hôn cúp vàng"/><div className="award-photo-content">{danhHieu?<><b>{danhHieu.ten_giai}</b><small>{danhHieu.nam} · {danhHieu.player?.ho_ten||danhHieu.thanh_tich||danhHieu.player_id}</small></>:<><b>Danh sách tiêu biểu</b><small>Danh sách cuối năm sẽ được cập nhật tại đây</small></>}</div></section></div>}
 </div>
}
