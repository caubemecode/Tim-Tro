// Structured catalog matching database/seed.sql (HaUI area).
// Used on first paint and seamlessly replaced when the SafeStay REST API responds.

export const STANDIN_PHOTOS = {
  nhon: {
    src: '/assets/img/photo-f10005632-960.jpg',
    srcSet: '/assets/img/photo-f10005632-500.jpg 500w, /assets/img/photo-f10005632-960.jpg 960w, /assets/img/photo-f10005632.jpg 1280w',
    width: 1280,
    height: 848,
    alt: 'Phòng trọ khép kín có khu bếp nhỏ, tủ lạnh mini và cửa thông vào khu giường ngủ',
  },
  cauDien: {
    src: '/assets/img/photo-f147942740-960.jpg',
    srcSet: '/assets/img/photo-f147942740-500.jpg 500w, /assets/img/photo-f147942740-960.jpg 960w',
    width: 960,
    height: 640,
    alt: 'Căn hộ mini sáng ban ngày với cửa sổ lớn, góc bàn học và khu sinh hoạt lát sàn gỗ',
  },
  tayTuu: {
    src: '/assets/img/photo-f187101714-960.jpg',
    srcSet: '/assets/img/photo-f187101714-500.jpg 500w, /assets/img/photo-f187101714-960.jpg 960w, /assets/img/photo-f187101714.jpg 1280w',
    width: 1280,
    height: 853,
    alt: 'Phòng studio có giường đôi, tủ quần áo trắng và cửa sổ lớn rèm hai lớp đón nắng',
  },
  nguyenXa: {
    src: '/assets/img/photo-f27294315-960.jpg',
    srcSet: '/assets/img/photo-f27294315-500.jpg 500w, /assets/img/photo-f27294315-960.jpg 960w, /assets/img/photo-f27294315.jpg 1280w',
    width: 1280,
    height: 848,
    alt: 'Phòng ở gọn gàng có bàn học gần cửa sổ và không gian nghỉ tách riêng',
  },
  hoTungMau: {
    src: '/assets/img/photo-f84844625-960.jpg',
    srcSet: '/assets/img/photo-f84844625-500.jpg 500w, /assets/img/photo-f84844625-960.jpg 960w, /assets/img/photo-f84844625.jpg 1280w',
    width: 1280,
    height: 853,
    alt: 'Phòng ký túc xá giường tầng gỗ có rèm che riêng từng ô, tủ đồ cá nhân và cửa sổ thoáng',
  },
  navFeature: {
    src: '/assets/img/photo-f27294315-960.jpg',
    srcSet: '/assets/img/photo-f27294315-500.jpg 500w, /assets/img/photo-f27294315-960.jpg 960w, /assets/img/photo-f27294315.jpg 1280w',
    width: 1280,
    height: 848,
    alt: 'Căn hộ cho thuê có khu bàn học cạnh cửa sổ và phòng ngủ tách riêng',
  },
};

export const FALLBACK_UNIVERSITIES = [
  { TruongHocId: 1, MaTruong: 'HaUI_CS1', TenTruong: 'ĐH Công nghiệp Hà Nội — Cơ sở 1', KhuVuc: 'Đường Cầu Diễn, Bắc Từ Liêm' },
  { TruongHocId: 2, MaTruong: 'HaUI_CS2', TenTruong: 'ĐH Công nghiệp Hà Nội — Cơ sở 2', KhuVuc: 'Đường Tây Tựu, Bắc Từ Liêm' },
  { TruongHocId: 3, MaTruong: 'TMU', TenTruong: 'ĐH Thương mại', KhuVuc: 'Đường Hồ Tùng Mậu, Cầu Giấy' },
  { TruongHocId: 4, MaTruong: 'VNU_UET', TenTruong: 'ĐH Quốc gia Hà Nội', KhuVuc: 'Đường Xuân Thủy, Cầu Giấy' },
  { TruongHocId: 5, MaTruong: 'HUMG', TenTruong: 'ĐH Mỏ - Địa chất', KhuVuc: 'Phố Viên, Bắc Từ Liêm' },
];

export const FALLBACK_ROOMS = [
  {
    PhongTroId: 1,
    TieuDe: 'Phòng khép kín Phố Nhổn',
    LoaiPhong: 'Phòng trọ khép kín',
    TenKhuVuc: 'Phố Nhổn, Minh Khai',
    TruongGanNhatId: 1,
    TruongGanNhat: 'HaUI Cơ sở 1',
    KhoangCachKm: 0.35,
    GiaThueThang: 2500000,
    TienCoc: 2500000,
    DienTich: 22,
    GiaDien: 3800,
    GiaNuoc: 28000,
    PhiDichVu: 120000,
    MucDoNgap: 'An toàn',
    TuyenDuong: 'Đi bộ qua ngõ Phố Nhổn vào cổng chính HaUI',
    CanhBaoTuyen: 'Không ghi nhận ngập sâu trên tuyến đi bộ 350 m',
    DaXacMinhChuTro: true,
    SoNguoiToiDa: 2,
    TienIch: ['Điều hòa', 'Nóng lạnh', 'Công tơ riêng', 'Khóa vân tay'],
    photo: STANDIN_PHOTOS.nhon,
  },
  {
    PhongTroId: 2,
    TieuDe: 'Phòng trọ chung cư mini Cầu Diễn',
    LoaiPhong: 'Chung cư mini',
    TenKhuVuc: 'Đường Cầu Diễn, Phúc Diễn',
    TruongGanNhatId: 1,
    TruongGanNhat: 'HaUI Cơ sở 1',
    KhoangCachKm: 1.29,
    GiaThueThang: 3600000,
    TienCoc: 3600000,
    DienTich: 28,
    GiaDien: 4000,
    GiaNuoc: 30000,
    PhiDichVu: 180000,
    MucDoNgap: 'Chú ý',
    TuyenDuong: 'Đường Cầu Diễn hướng về Nhổn',
    CanhBaoTuyen: 'Đoạn giao Phố Kiều Mai có phản ánh đọng nước khi mưa lớn',
    DaXacMinhChuTro: true,
    SoNguoiToiDa: 2,
    TienIch: ['Thang máy', 'Ban công thoáng', 'Bếp tách riêng', 'Chỗ để xe'],
    photo: STANDIN_PHOTOS.cauDien,
  },
  {
    PhongTroId: 3,
    TieuDe: 'Phòng trọ khu Nguyên Xá',
    LoaiPhong: 'Phòng trọ sinh viên',
    TenKhuVuc: 'Nguyên Xá, Minh Khai',
    TruongGanNhatId: 1,
    TruongGanNhat: 'HaUI Cơ sở 1',
    KhoangCachKm: 0.6,
    GiaThueThang: 1900000,
    TienCoc: 1900000,
    DienTich: 18,
    GiaDien: 3500,
    GiaNuoc: 25000,
    PhiDichVu: 90000,
    MucDoNgap: 'Chú ý',
    TuyenDuong: 'Đường Nguyên Xá nối Quốc lộ 32',
    CanhBaoTuyen: 'Cửa ngõ giao Ngã tư Nhổn thoát nước chậm khoảng 30 phút sau mưa to',
    DaXacMinhChuTro: true,
    SoNguoiToiDa: 2,
    TienIch: ['Nóng lạnh', 'Giờ giấc tự do', 'Gần chợ sinh viên', 'Wifi tốc độ cao'],
    photo: STANDIN_PHOTOS.nguyenXa,
  },
  {
    PhongTroId: 4,
    TieuDe: 'Phòng trọ studio đường Tây Tựu',
    LoaiPhong: 'Căn hộ studio',
    TenKhuVuc: 'Đường Tây Tựu, Bắc Từ Liêm',
    TruongGanNhatId: 2,
    TruongGanNhat: 'HaUI Cơ sở 2',
    KhoangCachKm: 0.4,
    GiaThueThang: 3200000,
    TienCoc: 3200000,
    DienTich: 30,
    GiaDien: 3800,
    GiaNuoc: 28000,
    PhiDichVu: 150000,
    MucDoNgap: 'An toàn',
    TuyenDuong: 'Trục đường Tây Tựu tới cổng HaUI CS2',
    CanhBaoTuyen: 'Nền đường cao, chưa có phản ánh ngập trong mùa mưa gần đây',
    DaXacMinhChuTro: true,
    SoNguoiToiDa: 2,
    TienIch: ['Full nội thất', 'Cửa sổ lớn', 'Máy giặt chung', 'Camera an ninh'],
    photo: STANDIN_PHOTOS.tayTuu,
  },
  {
    PhongTroId: 5,
    TieuDe: 'Phòng KTX sinh viên Hồ Tùng Mậu',
    LoaiPhong: 'KTX / Sleepbox',
    TenKhuVuc: 'Đường Hồ Tùng Mậu, Mai Dịch',
    TruongGanNhatId: 3,
    TruongGanNhat: 'ĐH Thương mại',
    KhoangCachKm: 0.45,
    GiaThueThang: 1600000,
    TienCoc: 1600000,
    DienTich: 15,
    GiaDien: 0,
    GiaNuoc: 0,
    PhiDichVu: 0,
    TronGoi: true,
    MucDoNgap: 'An toàn',
    TuyenDuong: 'Trục đường Hồ Tùng Mậu, tuyến buýt 32 đi thẳng HaUI',
    CanhBaoTuyen: 'Tuyến đường chính thoát nước ổn định, thuận tiện đi xe buýt',
    DaXacMinhChuTro: true,
    SoNguoiToiDa: 1,
    TienIch: ['Trọn gói điện nước', 'Tủ khóa riêng', 'Dọn vệ sinh tuần', 'Gần trạm buýt 32'],
    photo: STANDIN_PHOTOS.hoTungMau,
  },
];

export const FALLBACK_FLOOD_ZONES = [
  { id: 1, ten: 'Đường Văn Tiến Dũng giao Quốc lộ 32', mucDo: 'Nghiêm trọng', mucNuoc: '30–45 cm', luuY: 'Nên vòng qua đường Tây Tựu khi mưa lớn kéo dài' },
  { id: 2, ten: 'Ngã tư Nhổn, Minh Khai', mucDo: 'Trung bình', mucNuoc: '15–25 cm', luuY: 'Đọng nước cục bộ ở làn ngoài sát vỉa hè' },
  { id: 3, ten: 'Phố Kiều Mai, Phúc Diễn', mucDo: 'Trung bình', mucNuoc: '20–30 cm', luuY: 'Thoát nước chậm vào giờ tan tầm mưa lớn' },
  { id: 4, ten: 'Ngã ba Đình Quán, Bắc Từ Liêm', mucDo: 'Nhẹ', mucNuoc: '10–15 cm', luuY: 'Ngập nông khoảng 20 phút rồi rút' },
];

export const FALLBACK_ROOMMATES = [
  {
    id: 1,
    ten: 'Hoàng Đức Minh',
    truong: 'Công nghệ thông tin · HaUI',
    khuVuc: 'Phố Nhổn, Bắc Từ Liêm',
    nganSach: '2,0 triệu / tháng',
    loiSong: 'Ngủ trước 23:30 · Không hút thuốc',
    diemPhuHop: 92,
  },
  {
    id: 2,
    ten: 'Nguyễn Thu Trang',
    truong: 'Kế toán · HaUI',
    khuVuc: 'Nguyên Xá, Minh Khai',
    nganSach: '1,8 triệu / tháng',
    loiSong: 'Nấu ăn chung · Gọn gàng',
    diemPhuHop: 88,
  },
  {
    id: 3,
    ten: 'Lê Tuấn Anh',
    truong: 'Quản trị kinh doanh · ĐH Thương mại',
    khuVuc: 'Đường Hồ Tùng Mậu, Cầu Giấy',
    nganSach: '2,5 triệu / tháng',
    loiSong: 'Giờ giấc linh hoạt · Yên tĩnh khi học',
    diemPhuHop: 84,
  },
];

export const FALLBACK_COMMUNITY_48H = [
  {
    id: 1,
    loai: 'Cảnh báo đặt cọc',
    khuVuc: 'Nguyên Xá, Minh Khai',
    noiDung: 'Phản ánh ẩn danh về tài khoản yêu cầu chuyển trước 500 nghìn để giữ chìa khóa khi chưa hẹn xem phòng.',
    thoiHan: 'Còn 36 giờ xác minh',
  },
  {
    id: 2,
    loai: 'Phản ánh ngập đường',
    khuVuc: 'Đường Văn Tiến Dũng, Bắc Từ Liêm',
    noiDung: 'Đoạn nối ra Quốc lộ 32 đọng nước sâu nửa bánh xe sau cơn mưa tối qua, sinh viên nên đi hướng Tây Tựu.',
    thoiHan: 'Đã xác thực',
  },
  {
    id: 3,
    loai: 'Chia sẻ giá điện nước',
    khuVuc: 'Phố Nhổn, Bắc Từ Liêm',
    noiDung: 'Các dãy trọ có công tơ riêng đang tính điện 3.500–3.800 đ/kWh; cần chụp ảnh chỉ số đồng hồ khi nhận phòng.',
    thoiHan: 'Đã xác thực',
  },
];

export function estimateMonthlyCost(room, people = 1) {
  if (room.TronGoi || (room.GiaDien === 0 && room.GiaNuoc === 0 && room.PhiDichVu === 0)) {
    return {
      rent: room.GiaThueThang,
      electric: 0,
      water: 0,
      service: 0,
      total: room.GiaThueThang,
      perPerson: Math.round(room.GiaThueThang / Math.max(1, people)),
    };
  }
  const electric = (room.GiaDien || 3800) * 80; // 80 kWh sinh viên cơ bản
  const water = (room.GiaNuoc || 28000) * 3;    // 3 m3 / phòng
  const service = room.PhiDichVu || 100000;
  const total = (room.GiaThueThang || 0) + electric + water + service;
  return {
    rent: room.GiaThueThang || 0,
    electric,
    water,
    service,
    total,
    perPerson: Math.round(total / Math.max(1, people)),
  };
}

export function formatMillion(vnd) {
  if (!vnd) return 'Liên hệ';
  const m = vnd / 1000000;
  const text = Number.isInteger(m) ? String(m) : m.toFixed(2).replace(/0$/, '').replace('.', ',');
  return `${text} triệu`;
}

export function formatVnd(vnd) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(vnd || 0))} đ`;
}

export function resolveRoomPhoto(room, index = 0) {
  if (room?.photo?.src) return room.photo;
  const fallbackList = [
    STANDIN_PHOTOS.nhon,
    STANDIN_PHOTOS.cauDien,
    STANDIN_PHOTOS.nguyenXa,
    STANDIN_PHOTOS.tayTuu,
    STANDIN_PHOTOS.hoTungMau,
  ];
  return fallbackList[index % fallbackList.length];
}
