import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileCheck2,
  Building2,
  Users,
  ShieldAlert,
  GraduationCap,
  MapPin,
  Tag,
  BookOpen,
  Sliders,
  History,
  Menu,
  X,
  ExternalLink,
  RefreshCw,
  LogOut,
  Search,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  Plus,
  Download,
  AlertTriangle,
  Database,
  Eye,
  Calendar,
  Home,
  Trash2,
  Edit3,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';

const ROOM_STATUS_LABELS = {
  NHAP: { label: 'Bản nháp', cls: 'bg-slate-100 text-slate-700' },
  CHO_DUYET: { label: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800' },
  DA_DUYET: { label: 'Đang hiển thị', cls: 'bg-emerald-100 text-emerald-800' },
  BI_TU_CHOI: { label: 'Cần sửa lại', cls: 'bg-orange-100 text-orange-800' },
  TAM_AN: { label: 'Tạm ẩn', cls: 'bg-slate-200 text-slate-700' },
  HET_HAN: { label: 'Hết hạn', cls: 'bg-slate-200 text-slate-600' },
  DA_CHO_THUE: { label: 'Đã cho thuê', cls: 'bg-sky-100 text-sky-800' },
  VI_PHAM: { label: 'Ẩn do vi phạm', cls: 'bg-rose-100 text-rose-800' },
};

const ROLE_LABELS = {
  QUANTRIVIEN: 'Quản trị viên',
  CHUTRO: 'Chủ nhà trọ',
  SINHVIEN: 'Người thuê / Sinh viên',
  KHACH: 'Khách',
};

const REGION_LABELS = {
  BAC: 'Miền Bắc',
  TRUNG: 'Miền Trung',
  NAM: 'Miền Nam',
};

const CAMPAIGN_STATUS_LABELS = {
  CHO_DUYET: 'Chờ duyệt',
  DANG_HOAT_DONG: 'Đang chạy',
  TAM_DUNG: 'Tạm dừng',
  KET_THUC: 'Đã kết thúc',
};

const CONFIG_HUMAN_META = {
  AI_DAILY_LIMIT_KHACH: {
    group: 'Hỏi đáp & Tư vấn tìm phòng',
    title: 'Số lượt hỏi mỗi ngày (Khách chưa đăng nhập)',
    desc: 'Số lần khách ghé xem web chưa tạo tài khoản được nhắn hỏi và tra phòng trong một ngày.',
    unit: 'lượt/ngày',
  },
  AI_DAILY_LIMIT_SINHVIEN: {
    group: 'Hỏi đáp & Tư vấn tìm phòng',
    title: 'Số lượt hỏi mỗi ngày (Thành viên đã đăng nhập)',
    desc: 'Số lần người thuê đã đăng nhập được hỏi tư vấn và kẻ bảng so sánh phòng trong ngày.',
    unit: 'lượt/ngày',
  },
  TINDANG_EXPIRATION_DAYS: {
    group: 'Tin cho thuê, Báo cáo & Bảng tin',
    title: 'Thời hạn mở hiển thị tin phòng',
    desc: 'Số ngày tin cho thuê tự động đóng hiển thị nếu chủ nhà chưa bấm gia hạn.',
    unit: 'ngày',
  },
  REPORT_PRIORITY_THRESHOLD: {
    group: 'Tin cho thuê, Báo cáo & Bảng tin',
    title: 'Mốc phản ánh cần kiểm tra gấp',
    desc: 'Khi một phòng hoặc tài khoản bị phản ánh chạm ngưỡng này, hồ sơ tự nổi đỏ lên đầu ca trực.',
    unit: 'phản ánh',
  },
  ANONYMOUS_REPORT_HOURS: {
    group: 'Tin cho thuê, Báo cáo & Bảng tin',
    title: 'Thời gian lưu bài phản ánh ẩn danh',
    desc: 'Số giờ bài chia sẻ ẩn danh hiển thị trên bảng phản ánh khu vực.',
    unit: 'giờ',
  },
  VOUCHER_HOLD_HOURS: {
    group: 'Mã giảm giá & Giá điện nước tham khảo',
    title: 'Thời gian giữ mã giảm giá sau khi nhận',
    desc: 'Số giờ hệ thống giữ mã đã lưu để khách qua xem phòng trực tiếp và chốt với chủ nhà.',
    unit: 'giờ',
  },
  VOUCHER_RECONCILE_HOURS: {
    group: 'Mã giảm giá & Giá điện nước tham khảo',
    title: 'Hạn hai bên xác nhận tiền giảm tháng đầu',
    desc: 'Số giờ chờ bên còn lại bấm xác nhận khớp số tiền giảm sau khi một bên đã xác nhận.',
    unit: 'giờ',
  },
  PRICE_REF_ELECTRIC: {
    group: 'Mã giảm giá & Giá điện nước tham khảo',
    title: 'Giá điện sinh hoạt tham khảo',
    desc: 'Đơn giá điện trung bình dùng làm mốc đối chiếu khi xem bảng tính chi phí hàng tháng.',
    unit: 'đ/kWh',
  },
  PRICE_REF_WATER_M3: {
    group: 'Mã giảm giá & Giá điện nước tham khảo',
    title: 'Giá nước sạch tham khảo',
    desc: 'Đơn giá nước máy theo đồng hồ dùng làm mốc tham khảo cho người đi thuê.',
    unit: 'đ/m³',
  },
  INVITATION_EXPIRATION_DAYS: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Thời hạn lời mời ở ghép tự đóng',
    desc: 'Số ngày lời mời làm quen ở ghép tự hết hạn nếu người nhận chưa phản hồi.',
    unit: 'ngày',
  },
  WEIGHT_ROOMMATE_BUDGET: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Độ ưu tiên: Tầm tiền thuê hàng tháng',
    desc: 'Tỷ trọng so khớp mức tiền phòng có thể chi trả mỗi người khi gợi ý bạn ở ghép.',
    unit: '%',
  },
  WEIGHT_ROOMMATE_LOCATION: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Độ ưu tiên: Khu vực & trường học',
    desc: 'Tỷ trọng so khớp khu vực muốn thuê và trường đại học gần nhau.',
    unit: '%',
  },
  WEIGHT_ROOMMATE_SCHEDULE: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Độ ưu tiên: Giờ giấc đi ngủ & sinh hoạt',
    desc: 'Tỷ trọng so khớp thói quen ngủ sớm, thức khuya hoặc đi làm ca.',
    unit: '%',
  },
  WEIGHT_ROOMMATE_CLEANLINESS: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Độ ưu tiên: Nếp sống gọn gàng, sạch sẽ',
    desc: 'Tỷ trọng so khớp thói quen dọn dẹp phòng và khu sinh hoạt chung.',
    unit: '%',
  },
  WEIGHT_ROOMMATE_SMOKING: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Độ ưu tiên: Thói quen hút thuốc lá',
    desc: 'Tỷ trọng so khớp yêu cầu phòng không khói thuốc giữa hai người.',
    unit: '%',
  },
  WEIGHT_ROOMMATE_OTHERS: {
    group: 'Ghép bạn ở chung phòng',
    title: 'Độ ưu tiên: Nấu ăn, thú cưng & bạn đến chơi',
    desc: 'Tỷ trọng so khớp việc nấu cơm tại phòng, nuôi mèo/chó và dẫn bạn về phòng.',
    unit: '%',
  },
};

const CONFIG_GROUP_ORDER = [
  'Hỏi đáp & Tư vấn tìm phòng',
  'Tin cho thuê, Báo cáo & Bảng tin',
  'Mã giảm giá & Giá điện nước tham khảo',
  'Ghép bạn ở chung phòng',
  'Tham số vận hành khác',
];

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeNav, setActiveNav] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [landlordRequests, setLandlordRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [areas, setAreas] = useState([]);
  const [floodPoints, setFloodPoints] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [googleKeyActive, setGoogleKeyActive] = useState(false);
  const [googleConfigInfo, setGoogleConfigInfo] = useState({ maskedKey: '', model: 'gemini-2.5-flash', temperature: 0.65 });
  const [geminiForm, setGeminiForm] = useState({ apiKey: '', model: 'gemini-2.5-flash', temperature: '0.65' });
  const [geminiTestReply, setGeminiTestReply] = useState('');
  const [geminiTesting, setGeminiTesting] = useState(false);
  const [configs, setConfigs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [roomSearch, setRoomSearch] = useState('');
  const [roomStatusFilter, setRoomStatusFilter] = useState('');
  const [roomRegionFilter, setRoomRegionFilter] = useState('');
  const [reasonInputs, setReasonInputs] = useState({});

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');

  const [uniRegionFilter, setUniRegionFilter] = useState('');
  const [uniBoardingFilter, setUniBoardingFilter] = useState('');
  const [uniSearch, setUniSearch] = useState('');
  const [newUni, setNewUni] = useState({
    maVietTat: '',
    tenTruong: '',
    coSo: 'Cơ sở chính',
    tinhThanh: '',
    mien: 'BAC',
    loaiTruong: 'DAN_SU',
    noiTruBatBuoc: false,
    ghiChuNoiTru: '',
  });

  const [newArea, setNewArea] = useState({ tenKhuVuc: '', quanHuyen: '', tinhThanh: '', mien: 'BAC' });

  const defaultEndDate = new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const [voucherForm, setVoucherForm] = useState({
    id: null,
    maCode: '',
    tenUuDai: '',
    loaiGiam: 'SO_TIEN',
    giaTriGiam: '200000',
    giamToiDa: '',
    tongSoSuat: '15',
    thoiGianGiuGio: '24',
    ketThucNgay: defaultEndDate,
    benTaiTro: 'NEN_TANG',
    moTaDieuKien: '',
    roomIds: [],
  });
  const [voucherRoomRegion, setVoucherRoomRegion] = useState('');
  const [voucherRoomArea, setVoucherRoomArea] = useState('');

  const [kbForm, setKbForm] = useState({ id: null, chuDe: 'HUONG_DAN_THUE', tieuDe: '', noiDung: '', tuKhoa: '' });
  const [draftConfigs, setDraftConfigs] = useState({});

  const [dateRange, setDateRange] = useState({ fromDate: '', toDate: '' });
  const [zoomImage, setZoomImage] = useState(null);

  const notify = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev));
    }, 5000);
  };

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        stRes,
        lsRes,
        lrRes,
        usRes,
        rpRes,
        unRes,
        arRes,
        vcRes,
        kbRes,
        cfRes,
        lgRes,
      ] = await Promise.all([
        api.get('/admin/statistics'),
        api.get('/admin/listings'),
        api.get('/admin/landlord-requests'),
        api.get('/admin/users'),
        api.get('/admin/reports'),
        api.get('/admin/universities'),
        api.get('/admin/areas'),
        api.get('/vouchers/admin/overview').catch(() => ({ data: { campaigns: [], claims: [] } })),
        api.get('/admin/knowledge'),
        api.get('/admin/configs'),
        api.get('/admin/audit-logs'),
      ]);

      if (stRes.data?.success) setStats(stRes.data.data);
      if (lsRes.data?.success) setListings(lsRes.data.listings || []);
      if (lrRes.data?.success) setLandlordRequests(lrRes.data.requests || []);
      if (usRes.data?.success) setUsers(usRes.data.users || []);
      if (rpRes.data?.success) setReports(rpRes.data.reports || []);
      if (unRes.data?.success) setUniversities(unRes.data.universities || []);
      if (arRes.data?.success) {
        setAreas(arRes.data.areas || []);
        setFloodPoints(arRes.data.floodPoints || []);
      }
      setCampaigns(vcRes.data?.campaigns || []);
      setDisputes((vcRes.data?.claims || []).filter((c) => c.TrangThai === 'TRANH_CHAP'));
      if (kbRes.data?.success) {
        setKnowledge(kbRes.data.articles || []);
        setGoogleKeyActive(Boolean(kbRes.data.googleKeyActive));
        if (kbRes.data.googleConfig) {
          setGoogleConfigInfo(kbRes.data.googleConfig);
          setGeminiForm((prev) => ({
            ...prev,
            model: kbRes.data.googleConfig.model || 'gemini-2.5-flash',
            temperature: String(kbRes.data.googleConfig.temperature ?? 0.65),
          }));
        }
      }
      if (cfRes.data?.success) {
        const list = cfRes.data.configs || [];
        setConfigs(list);
        const map = {};
        list.forEach((c) => {
          map[c.MaCauHinh] = c.GiaTri;
        });
        setDraftConfigs(map);
      }
      if (lgRes.data?.success) setAuditLogs(lgRes.data.logs || []);
    } catch {
      notify('error', 'Không tải đủ dữ liệu quản trị. Kiểm tra kết nối máy chủ rồi bấm Tải lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const pendingRoomsCount = listings.filter((l) => l.TrangThai === 'CHO_DUYET').length;
  const openReportsCount = reports.filter((r) => r.TrangThai === 'CHO_XU_LY').length;
  const pendingLandlordsCount = landlordRequests.filter((r) => r.TrangThai === 'CHO_DUYET').length;

  const MENU_SECTIONS = [
    {
      heading: 'HỆ THỐNG',
      items: [
        { id: 'overview', label: 'Bảng điều khiển', icon: LayoutDashboard },
        { id: 'logs', label: 'Nhật ký ca trực', icon: History },
      ],
    },
    {
      heading: 'KIỂM DUYỆT & VẬN HÀNH',
      items: [
        { id: 'moderation', label: 'Hàng chờ duyệt tin', icon: FileCheck2, badge: pendingRoomsCount, badgeTone: 'amber' },
        { id: 'all-rooms', label: 'Quản lý phòng trọ', icon: Building2, badge: listings.length },
        { id: 'reports', label: 'Báo cáo & Khiếu nại', icon: ShieldAlert, badge: openReportsCount, badgeTone: 'rose' },
        { id: 'landlords', label: 'Hồ sơ chủ trọ', icon: CheckCircle2, badge: pendingLandlordsCount, badgeTone: 'emerald' },
      ],
    },
    {
      heading: 'DANH MỤC & DỮ LIỆU',
      items: [
        { id: 'users', label: 'Danh mục thành viên', icon: Users },
        { id: 'universities', label: 'Trường ĐH 3 miền', icon: GraduationCap, badge: universities.length },
        { id: 'areas', label: 'Khu vực & Điểm ngập', icon: MapPin },
        { id: 'vouchers', label: 'Mã giảm tháng đầu', icon: Tag },
      ],
    },
    {
      heading: 'TƯ VẤN & HẠN MỨC',
      items: [
        { id: 'knowledge', label: 'Kho tri thức & File Train', icon: BookOpen },
        { id: 'configs', label: 'Cấu hình & Hạn mức', icon: Sliders },
      ],
    },
  ];

  const currentMenuTitle =
    MENU_SECTIONS.flatMap((s) => s.items).find((i) => i.id === activeNav)?.label || 'Bảng điều khiển';

  const handleModerateRoom = async (maTin, action) => {
    const reason = (reasonInputs[`room-${maTin}`] || '').trim();
    if (action !== 'APPROVE' && reason.length < 3) {
      notify('error', 'Cần ghi rõ lý do vào ô ghi chú trước khi từ chối hoặc ẩn tin.');
      return;
    }
    try {
      const res = await api.put(`/admin/listings/${maTin}/moderate`, { action, reason });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa thực hiện được thao tác duyệt tin.');
    }
  };

  const handleLandlordDecision = async (reqId, action) => {
    const reason = (reasonInputs[`ll-${reqId}`] || '').trim();
    if (action === 'REJECT' && reason.length < 3) {
      notify('error', 'Vui lòng ghi rõ lý do chưa duyệt hồ sơ chủ trọ.');
      return;
    }
    try {
      const res = await api.put(`/admin/landlord-requests/${reqId}`, { action, reason });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa xử lý được hồ sơ chủ trọ.');
    }
  };

  const handleUserStatus = async (u, nextStatus) => {
    const reason = (reasonInputs[`user-${u.MaNguoiDung}`] || '').trim();
    if (nextStatus === 'KHOA' && reason.length < 3) {
      notify('error', `Nhập lý do khóa tài khoản #${u.MaNguoiDung} trước khi xác nhận.`);
      return;
    }
    try {
      const res = await api.put(`/admin/users/${u.MaNguoiDung}/status`, { status: nextStatus, reason });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa đổi được trạng thái tài khoản.');
    }
  };

  const handleResolveReport = async (maBaoCao, status) => {
    const ketQua = (reasonInputs[`rep-${maBaoCao}`] || '').trim();
    try {
      const res = await api.put(`/admin/reports/${maBaoCao}`, { status, ketQua });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa cập nhật được báo cáo.');
    }
  };

  const handleToggleUrgentReport = async (r) => {
    try {
      const res = await api.put(`/admin/reports/${r.MaBaoCao}`, { mucDoKhan: !r.MucDoKhan });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch {
      notify('error', 'Chưa đổi được cờ khẩn cấp.');
    }
  };

  const handleToggleBoardingSchool = async (u) => {
    try {
      const nextBoarding = !u.NoiTruBatBuoc;
      const res = await api.put(`/admin/universities/${u.MaTruong}`, {
        noiTruBatBuoc: nextBoarding,
        loaiTruong: nextBoarding ? (u.LoaiTruong === 'DAN_SU' ? 'QUAN_DOI' : u.LoaiTruong) : 'DAN_SU',
        ghiChuNoiTru: nextBoarding
          ? u.GhiChuNoiTru || `Học viên ${u.TenTruong} ở nội trú tập trung 100% trong doanh trại, không thuê trọ bên ngoài.`
          : null,
      });
      if (res.data?.success) {
        notify('success', `Đã cập nhật chế độ nội trú cho ${u.TenTruong}.`);
        loadAllAdminData();
      }
    } catch {
      notify('error', 'Chưa cập nhật được trường đại học.');
    }
  };

  const handleAddUniversity = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/admin/universities', newUni);
      if (res.data?.success) {
        notify('success', res.data.message);
        setNewUni({
          maVietTat: '',
          tenTruong: '',
          coSo: 'Cơ sở chính',
          tinhThanh: '',
          mien: 'BAC',
          loaiTruong: 'DAN_SU',
          noiTruBatBuoc: false,
          ghiChuNoiTru: '',
        });
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa thêm được trường đại học.');
    }
  };

  const handleAddArea = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/admin/areas', newArea);
      if (res.data?.success) {
        notify('success', res.data.message);
        setNewArea({ tenKhuVuc: '', quanHuyen: '', tinhThanh: '', mien: 'BAC' });
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa thêm được khu vực.');
    }
  };

  const handleSaveKnowledge = async (e) => {
    e.preventDefault();
    try {
      if (kbForm.id) {
        const res = await api.put(`/admin/knowledge/${kbForm.id}`, kbForm);
        if (res.data?.success) notify('success', res.data.message);
      } else {
        const res = await api.post('/admin/knowledge', kbForm);
        if (res.data?.success) notify('success', res.data.message);
      }
      setKbForm({ id: null, chuDe: 'HUONG_DAN_THUE', tieuDe: '', noiDung: '', tuKhoa: '' });
      loadAllAdminData();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa lưu được mục tri thức.');
    }
  };

  const handleToggleKnowledge = async (art) => {
    try {
      await api.put(`/admin/knowledge/${art.MaTriThuc}`, { kichHoat: !art.KichHoat });
      loadAllAdminData();
    } catch {
      notify('error', 'Chưa đổi được trạng thái hiển thị bài hướng dẫn.');
    }
  };

  const handleSyncTrainingFile = async () => {
    try {
      const res = await api.post('/admin/sync-training-data');
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa đồng bộ được file train.');
    }
  };

  const handleSaveGeminiConfig = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        model: geminiForm.model,
        temperature: parseFloat(geminiForm.temperature),
      };
      if (geminiForm.apiKey.trim()) {
        payload.apiKey = geminiForm.apiKey.trim();
      }
      const res = await api.put('/admin/gemini-config', payload);
      if (res.data?.success) {
        setGoogleKeyActive(Boolean(res.data.googleKeyActive));
        if (res.data.googleConfig) setGoogleConfigInfo(res.data.googleConfig);
        setGeminiForm((prev) => ({ ...prev, apiKey: '' }));
        notify('success', res.data.message);
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa lưu được cấu hình Gemini.');
    }
  };

  const handleTestGeminiConnection = async () => {
    setGeminiTesting(true);
    setGeminiTestReply('');
    try {
      const res = await api.post('/admin/gemini-test', {
        apiKey: geminiForm.apiKey.trim() || undefined,
        model: geminiForm.model,
        temperature: parseFloat(geminiForm.temperature),
      });
      if (res.data?.success) {
        setGeminiTestReply(res.data.reply || '');
        notify('success', res.data.message);
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa kết nối được với Google Gemini.');
    } finally {
      setGeminiTesting(false);
    }
  };

  const handleSaveConfigs = async (e) => {
    e.preventDefault();
    try {
      const payload = Object.entries(draftConfigs).map(([MaCauHinh, GiaTri]) => ({ MaCauHinh, GiaTri }));
      const res = await api.put('/admin/configs', { configs: payload });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa lưu được cấu hình.');
    }
  };

  const handleFilterStatsByDate = async (e) => {
    e.preventDefault();
    try {
      const qs = new URLSearchParams();
      if (dateRange.fromDate) qs.set('fromDate', dateRange.fromDate);
      if (dateRange.toDate) qs.set('toDate', dateRange.toDate);
      const res = await api.get(`/admin/statistics?${qs.toString()}`);
      if (res.data?.success) {
        setStats(res.data.data);
        notify('success', 'Đã cập nhật số liệu theo mốc ngày đã chọn.');
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Khoảng ngày lọc chưa hợp lệ.');
    }
  };

  const handleExportCsv = () => {
    const nowStr = new Date().toLocaleString('vi-VN');
    const lines = [
      ['Chỉ số vận hành SafeStay', 'Số lượng / Giá trị', 'Mốc chốt báo cáo'],
      ['Tổng thành viên đăng ký', stats?.users?.total ?? 0, nowStr],
      ['Người thuê / Sinh viên', stats?.users?.tenant ?? 0, nowStr],
      ['Chủ nhà trọ', stats?.users?.landlord ?? 0, nowStr],
      ['Tài khoản đang khóa', stats?.users?.locked ?? 0, nowStr],
      ['Tổng tin phòng', stats?.listings?.total ?? 0, nowStr],
      ['Phòng đang mở công khai', stats?.listings?.available ?? 0, nowStr],
      ['Tin đang chờ duyệt', stats?.listings?.pending ?? 0, nowStr],
      ['Tổng lịch hẹn xem phòng', stats?.appointments?.total ?? 0, nowStr],
      ['Báo cáo vi phạm đang mở', stats?.reports?.openReports ?? 0, nowStr],
      ['Trường ĐH trên hệ thống (3 miền)', stats?.universities?.total ?? 0, nowStr],
      ['Trường nội trú Quân đội / Công an', stats?.universities?.boardingOnly ?? 0, nowStr],
    ];
    if (stats?.filteredRangeSummary) {
      lines.push([
        `Kỳ lọc (${stats.filteredRangeSummary.fromDate || 'đầu'} -> ${stats.filteredRangeSummary.toDate || 'nay'})`,
        `Thành viên mới: ${stats.filteredRangeSummary.newUsers} | Tin mới: ${stats.filteredRangeSummary.newListings} | Lịch mới: ${stats.filteredRangeSummary.newAppointments}`,
        nowStr,
      ]);
    }
    const csvBody = lines
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bao-cao-van-hanh-safestay-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCampaignStatus = async (maUuDai, status) => {
    try {
      const res = await api.put(`/vouchers/admin/campaigns/${maUuDai}/status`, {
        status,
        reason: 'Cập nhật từ bảng quản trị vận hành',
      });
      if (res.data?.success) {
        notify('success', 'Đã cập nhật trạng thái chương trình giảm giá.');
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa đổi được trạng thái ưu đãi.');
    }
  };

  const resetVoucherForm = () => {
    setVoucherForm({
      id: null,
      maCode: '',
      tenUuDai: '',
      loaiGiam: 'SO_TIEN',
      giaTriGiam: '200000',
      giamToiDa: '',
      tongSoSuat: '15',
      thoiGianGiuGio: '24',
      ketThucNgay: defaultEndDate,
      benTaiTro: 'NEN_TANG',
      moTaDieuKien: '',
      roomIds: [],
    });
  };

  const handleStartEditVoucher = (c) => {
    setVoucherForm({
      id: c.MaUuDai,
      maCode: c.MaCode || '',
      tenUuDai: c.TenUuDai || '',
      loaiGiam: c.LoaiGiam || 'SO_TIEN',
      giaTriGiam: String(c.GiaTriGiam ?? ''),
      giamToiDa: c.GiamToiDa ? String(c.GiamToiDa) : '',
      tongSoSuat: String(c.TongSoSuat ?? 10),
      thoiGianGiuGio: String(c.ThoiGianGiuGio ?? 24),
      ketThucNgay: c.KetThucLuc ? new Date(c.KetThucLuc).toISOString().slice(0, 10) : defaultEndDate,
      benTaiTro: c.BenTaiTro || 'NEN_TANG',
      moTaDieuKien: c.MoTaDieuKien || '',
      roomIds: Array.isArray(c.roomIds) ? c.roomIds : [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleVoucherRoom = (maTin) => {
    setVoucherForm((prev) => ({
      ...prev,
      roomIds: prev.roomIds.includes(maTin) ? prev.roomIds.filter((x) => x !== maTin) : [...prev.roomIds, maTin],
    }));
  };

  const handleSaveVoucher = async (e) => {
    e.preventDefault();
    if (voucherForm.roomIds.length === 0) {
      notify('error', 'Hãy tick chọn ít nhất 1 phòng trọ áp dụng mã giảm giá này.');
      return;
    }
    const payload = {
      maCode: voucherForm.maCode.trim().toUpperCase(),
      tenUuDai: voucherForm.tenUuDai.trim(),
      loaiGiam: voucherForm.loaiGiam,
      giaTriGiam: Number(voucherForm.giaTriGiam),
      giamToiDa: voucherForm.loaiGiam === 'PHAN_TRAM' && voucherForm.giamToiDa ? Number(voucherForm.giamToiDa) : null,
      tongSoSuat: parseInt(voucherForm.tongSoSuat, 10),
      thoiGianGiuGio: parseInt(voucherForm.thoiGianGiuGio, 10) || 24,
      ketThucLuc: `${voucherForm.ketThucNgay}T23:59:59+07:00`,
      benTaiTro: voucherForm.benTaiTro,
      moTaDieuKien: voucherForm.moTaDieuKien.trim(),
      roomIds: voucherForm.roomIds,
      apDungNgay: true,
    };
    try {
      const res = voucherForm.id
        ? await api.put(`/vouchers/admin/campaigns/${voucherForm.id}`, payload)
        : await api.post('/vouchers/admin/campaigns', payload);
      if (res.data?.success) {
        notify('success', res.data.message);
        resetVoucherForm();
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa lưu được mã giảm giá.');
    }
  };

  const handleQuickGrantQuota = async (maUuDai, delta) => {
    try {
      const res = await api.patch(`/vouchers/admin/campaigns/${maUuDai}/quota`, { delta });
      if (res.data?.success) {
        notify('success', res.data.message);
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa cấp thêm được số lượng.');
    }
  };

  const handleDeleteVoucher = async (c) => {
    if (!window.confirm(`Xác nhận xóa mã giảm giá ${c.MaCode}?`)) return;
    try {
      const res = await api.delete(`/vouchers/admin/campaigns/${c.MaUuDai}`);
      if (res.data?.success) {
        notify('success', res.data.message);
        if (voucherForm.id === c.MaUuDai) resetVoucherForm();
        loadAllAdminData();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Chưa xóa được mã giảm giá.');
    }
  };

  const visibleModerationRooms = listings.filter((r) => r.TrangThai === 'CHO_DUYET');
  const filteredAllRooms = listings.filter((r) => {
    if (roomStatusFilter && r.TrangThai !== roomStatusFilter) return false;
    if (roomRegionFilter && r.Mien !== roomRegionFilter) return false;
    if (roomSearch.trim()) {
      const q = roomSearch.toLowerCase();
      return (
        String(r.MaTin).includes(q) ||
        String(r.TieuDe || '').toLowerCase().includes(q) ||
        String(r.TenChuTro || '').toLowerCase().includes(q) ||
        String(r.TinhThanh || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredUsers = users.filter((u) => {
    if (userRoleFilter && u.VaiTro !== userRoleFilter) return false;
    if (userStatusFilter && u.TrangThai !== userStatusFilter) return false;
    if (userSearch.trim()) {
      const q = userSearch.toLowerCase();
      return (
        String(u.MaNguoiDung).includes(q) ||
        String(u.HoTen || '').toLowerCase().includes(q) ||
        String(u.Email || '').toLowerCase().includes(q) ||
        String(u.SoDienThoai || '').includes(q)
      );
    }
    return true;
  });

  const filteredUniversities = universities.filter((u) => {
    if (uniRegionFilter && u.Mien !== uniRegionFilter) return false;
    if (uniBoardingFilter === '1' && !u.NoiTruBatBuoc) return false;
    if (uniBoardingFilter === '0' && u.NoiTruBatBuoc) return false;
    if (uniSearch.trim()) {
      const q = uniSearch.toLowerCase();
      return (
        String(u.TenTruong || '').toLowerCase().includes(q) ||
        String(u.MaVietTat || '').toLowerCase().includes(q) ||
        String(u.TinhThanh || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111c2d] text-slate-200 select-none">
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link to="/admin" className="flex items-center gap-2.5 text-white min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#c4f26a] text-[#0e3a2c] grid place-items-center font-bold shrink-0">
            <Home className="w-4 h-4 stroke-[2.3]" />
          </span>
          {!sidebarCollapsed && (
            <div className="truncate">
              <span className="font-display font-bold text-base tracking-tight block leading-none">SafeStay</span>
              <span className="text-[11px] text-slate-400">Quản trị vận hành</span>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          aria-label="Đóng menu quản trị"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
        {MENU_SECTIONS.map((sec) => (
          <div key={sec.heading} className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-400/80 uppercase">
                {sec.heading}
              </p>
            )}
            {sec.items.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors ${
                    active
                      ? 'bg-[#1e2f47] text-white shadow-sm border-l-2 border-[#c4f26a]'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#c4f26a]' : 'text-slate-400'}`} />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10.5px] font-bold rounded-md tabular-nums ${
                        item.badgeTone === 'amber'
                          ? 'bg-amber-400/20 text-amber-300'
                          : item.badgeTone === 'rose'
                          ? 'bg-rose-500/25 text-rose-300'
                          : item.badgeTone === 'emerald'
                          ? 'bg-emerald-400/20 text-emerald-300'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-white/10 text-xs text-slate-400 space-y-2 shrink-0">
        {!sidebarCollapsed && (
          <div className="px-2 py-1.5 rounded-lg bg-white/5">
            <p className="text-white font-semibold truncate">{user?.HoTen || 'Quản trị viên'}</p>
            <p className="text-[11px] text-slate-400 truncate">{user?.Email}</p>
          </div>
        )}
        <Link
          to="/"
          className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {!sidebarCollapsed && <span>Xem trang người dùng</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f3f5f8] text-[#14201b]">
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[256px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-[264px] h-full">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileMenuOpen(true);
                else setSidebarCollapsed((v) => !v);
              }}
              aria-label="Đóng mở thanh menu bên trái"
              className="w-9 h-9 rounded-lg border border-slate-200 grid place-items-center text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display font-bold text-base sm:text-lg text-slate-900 truncate">
              {currentMenuTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAllAdminData}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Xuất CSV Excel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title="Đăng xuất"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {feedback.text && (
            <div
              role="status"
              className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
                feedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <span>{feedback.text}</span>
              <button type="button" onClick={() => setFeedback({ type: '', text: '' })} className="text-xs underline">
                Đóng
              </button>
            </div>
          )}

          {/* Bảng tổng quan vận hành */}
          {activeNav === 'overview' && (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div>
                  <strong className="text-slate-900">SafeStay Vận hành trực tiếp</strong>
                  <span className="text-slate-500 ml-2">
                    Phủ dữ liệu {stats?.universities?.total ?? 0} trường ĐH 3 miền Bắc · Trung · Nam
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold">
                  TRỰC CA
                </span>
              </div>

              {(pendingRoomsCount > 0 || openReportsCount > 0 || pendingLandlordsCount > 0) && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-amber-900">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      Đang có <strong>{pendingRoomsCount}</strong> tin chờ duyệt,{' '}
                      <strong>{openReportsCount}</strong> báo cáo vi phạm mở và{' '}
                      <strong>{pendingLandlordsCount}</strong> hồ sơ xin mở quyền chủ trọ cần xử lý trong ca.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {pendingRoomsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('moderation')}
                        className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                      >
                        Mở hàng duyệt tin
                      </button>
                    )}
                    {openReportsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('reports')}
                        className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                      >
                        Xem báo cáo
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: 'Tổng thành viên đăng ký', val: stats?.users?.total ?? 0, sub: 'Toàn thời gian', color: 'bg-sky-500', icon: Users, nav: 'users' },
                  { label: 'Phòng đang còn trống', val: stats?.listings?.available ?? 0, sub: 'Đang mở công khai', color: 'bg-emerald-600', icon: Building2, nav: 'all-rooms' },
                  { label: 'Tin chờ kiểm duyệt', val: stats?.listings?.pending ?? 0, sub: 'Cần đối chiếu ảnh & giá', color: 'bg-amber-500', icon: FileCheck2, nav: 'moderation' },
                  { label: 'Báo cáo đang mở', val: stats?.reports?.openReports ?? 0, sub: 'Từ người đi xem thực tế', color: 'bg-rose-500', icon: ShieldAlert, nav: 'reports' },

                  { label: 'Người thuê / Sinh viên', val: stats?.users?.tenant ?? 0, sub: `Mới tháng này: ${stats?.users?.newThisMonth ?? 0}`, color: 'bg-teal-600', icon: Users, nav: 'users' },
                  { label: 'Chủ nhà trọ hoạt động', val: stats?.users?.landlord ?? 0, sub: `Chờ duyệt mới: ${stats?.pendingLandlordRequests ?? 0}`, color: 'bg-cyan-600', icon: Home, nav: 'landlords' },
                  { label: 'Lịch hẹn xem phòng', val: stats?.appointments?.total ?? 0, sub: `Đã đi xem: ${stats?.appointments?.completed ?? 0}`, color: 'bg-amber-600', icon: Calendar, nav: 'overview' },
                  { label: 'Tài khoản đang bị khóa', val: stats?.users?.locked ?? 0, sub: 'Đã thu hồi phiên', color: 'bg-rose-600', icon: Lock, nav: 'users' },

                  { label: 'Trường ĐH 3 miền', val: stats?.universities?.total ?? 0, sub: `Bắc ${stats?.universities?.north ?? 0} · Trung ${stats?.universities?.central ?? 0} · Nam ${stats?.universities?.south ?? 0}`, color: 'bg-[#0e3a2c]', icon: GraduationCap, nav: 'universities' },
                  { label: 'Trường nội trú Quân đội / CA', val: stats?.universities?.boardingOnly ?? 0, sub: 'Không phát sinh trọ ngoài', color: 'bg-slate-700', icon: ShieldAlert, nav: 'universities' },
                  { label: 'Chiến dịch giảm tháng đầu', val: stats?.vouchers?.activeCampaigns ?? 0, sub: `Đã đối chiếu: ${stats?.vouchers?.usedClaims ?? 0} lượt`, color: 'bg-emerald-500', icon: Tag, nav: 'vouchers' },
                  { label: 'Tiền giảm đã xác nhận', val: formatVndPrice(stats?.vouchers?.confirmedDiscountVnd ?? 0), sub: 'Trừ trực tiếp khi ký', color: 'bg-amber-500', icon: Tag, nav: 'vouchers' },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => setActiveNav(card.nav)}
                      className="text-left bg-white rounded-xl border border-slate-200/90 p-4 hover:border-slate-400 transition-colors flex items-start gap-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                    >
                      <span className={`w-10 h-10 rounded-lg ${card.color} text-white grid place-items-center shrink-0`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500 truncate">{card.label}</p>
                        <p className="font-display font-bold text-xl text-slate-900 tabular-nums mt-0.5 truncate">
                          {card.val}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">{card.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="border-l-4 border-[#0e3a2c] pl-3">
                    <h2 className="font-display font-bold text-sm uppercase tracking-wide text-slate-800">
                      Thống kê toàn thời gian
                    </h2>
                    <p className="text-xs text-slate-500">Đếm trực tiếp theo mã bản ghi trên SQL Server</p>
                  </div>
                  <div className="divide-y divide-slate-100 text-sm">
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-600">Tổng tin đăng phòng trọ</span>
                      <strong className="tabular-nums text-slate-900">{stats?.listings?.total ?? 0} tin</strong>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-600">Phòng đã duyệt & còn chỗ trống</span>
                      <strong className="tabular-nums text-emerald-700">{stats?.listings?.available ?? 0} phòng</strong>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-600">Tổng buổi hẹn xem phòng đã tạo</span>
                      <strong className="tabular-nums text-slate-900">{stats?.appointments?.total ?? 0} lịch</strong>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-600">Hồ sơ báo cáo đã xử lý xong</span>
                      <strong className="tabular-nums text-slate-900">{stats?.reports?.resolvedReports ?? 0} vụ</strong>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="border-l-4 border-amber-500 pl-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display font-bold text-sm uppercase tracking-wide text-slate-800">
                        Thống kê trong tháng & Lọc kỳ báo cáo
                      </h2>
                      <p className="text-xs text-slate-500">Đối chiếu biến động trong tháng hoặc chọn mốc ngày để xuất CSV</p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 text-sm">
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-slate-600">Thành viên mới trong tháng</span>
                      <strong className="tabular-nums text-slate-900">{stats?.users?.newThisMonth ?? 0} tài khoản</strong>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-slate-600">Tin phòng gửi mới trong tháng</span>
                      <strong className="tabular-nums text-slate-900">{stats?.listings?.newThisMonth ?? 0} tin</strong>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-slate-600">Lịch hẹn phát sinh trong tháng</span>
                      <strong className="tabular-nums text-slate-900">{stats?.appointments?.thisMonth ?? 0} lịch</strong>
                    </div>
                  </div>

                  <form onSubmit={handleFilterStatsByDate} className="pt-2 flex flex-wrap items-end gap-2">
                    <div className="flex-1 min-w-[130px]">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Từ ngày</label>
                      <input
                        type="date"
                        value={dateRange.fromDate}
                        onChange={(e) => setDateRange((p) => ({ ...p, fromDate: e.target.value }))}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <div className="flex-1 min-w-[130px]">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Đến ngày</label>
                      <input
                        type="date"
                        value={dateRange.toDate}
                        onChange={(e) => setDateRange((p) => ({ ...p, toDate: e.target.value }))}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <button type="submit" className="h-9 px-3.5 rounded-lg bg-slate-800 text-white text-xs font-semibold">
                      Áp dụng kỳ
                    </button>
                  </form>

                  {stats?.filteredRangeSummary && (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      Kết quả kỳ lọc: <strong>{stats.filteredRangeSummary.newUsers}</strong> thành viên mới ·{' '}
                      <strong>{stats.filteredRangeSummary.newListings}</strong> tin mới ·{' '}
                      <strong>{stats.filteredRangeSummary.newAppointments}</strong> lịch hẹn ·{' '}
                      <strong>{stats.filteredRangeSummary.newReports}</strong> báo cáo.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-display font-bold text-sm uppercase tracking-wide text-slate-800">
                  Phân bổ phòng đang mở theo khu vực 3 miền
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {(stats?.areaDistribution || []).map((a) => (
                    <div key={a.name} className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 truncate">{a.name}</span>
                      <strong className="font-mono text-[#0e3a2c] shrink-0">{a.value} phòng</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Duyệt tin đăng mới */}
          {activeNav === 'moderation' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Hàng chờ kiểm duyệt tin mới ({visibleModerationRooms.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Kiểm tra đủ tối thiểu 3 ảnh, đối chiếu đơn giá điện nước và tiền cọc trước khi mở công khai 30 ngày.
                  </p>
                </div>
              </div>

              {visibleModerationRooms.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Hiện không còn tin nào tồn đọng trong hàng chờ duyệt.
                </div>
              ) : (
                <div className="space-y-4">
                  {visibleModerationRooms.map((r) => (
                    <div key={r.MaTin} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                              #{r.MaTin}
                            </span>
                            <h3 className="font-semibold text-sm sm:text-base text-slate-900">{r.TieuDe}</h3>
                          </div>
                          <p className="text-xs text-slate-600">
                            {r.DiaChiChiTiet} · {r.TenKhuVuc} ({r.TinhThanh})
                          </p>
                          <p className="text-xs text-slate-600">
                            Chủ nhà: <strong>{r.TenChuTro}</strong> ({r.EmailChuTro} · {r.SdtChuTro || 'Chưa khai SĐT'}) · Số ảnh đã tải:{' '}
                            <strong className={r.SoAnh >= 3 ? 'text-emerald-700' : 'text-rose-700'}>{r.SoAnh} ảnh</strong>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-display font-bold text-lg text-[#0e3a2c] tabular-nums">
                            {formatVndPrice(r.GiaThue)}/tháng
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            Cọc: {formatVndPrice(r.TienCoc)} · {r.DienTich} m²
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
                        <input
                          type="text"
                          placeholder="Ghi lý do nếu trả lại yêu cầu sửa (ví dụ: ảnh mờ, thiếu đơn giá nước...)"
                          value={reasonInputs[`room-${r.MaTin}`] || ''}
                          onChange={(e) => setReasonInputs((p) => ({ ...p, [`room-${r.MaTin}`]: e.target.value }))}
                          className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            to={`/rooms/${r.MaTin}`}
                            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold inline-flex items-center gap-1 text-slate-700"
                          >
                            <Eye className="w-3.5 h-3.5" /> Xem tin
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleModerateRoom(r.MaTin, 'APPROVE')}
                            className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt đăng
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerateRoom(r.MaTin, 'REJECT')}
                            className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Yêu cầu sửa
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quản lý phòng trọ */}
          {activeNav === 'all-rooms' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={roomSearch}
                      onChange={(e) => setRoomSearch(e.target.value)}
                      placeholder="Tìm mã phòng, tiêu đề, chủ nhà, tỉnh..."
                      className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <select
                    value={roomRegionFilter}
                    onChange={(e) => setRoomRegionFilter(e.target.value)}
                    className="h-9 !py-0 px-3 rounded-lg border border-slate-300 text-xs"
                  >
                    <option value="">Cả 3 miền</option>
                    <option value="BAC">Miền Bắc</option>
                    <option value="TRUNG">Miền Trung</option>
                    <option value="NAM">Miền Nam</option>
                  </select>
                  <select
                    value={roomStatusFilter}
                    onChange={(e) => setRoomStatusFilter(e.target.value)}
                    className="h-9 !py-0 px-3 rounded-lg border border-slate-300 text-xs"
                  >
                    <option value="">Mọi trạng thái</option>
                    <option value="DA_DUYET">Đang hiển thị</option>
                    <option value="CHO_DUYET">Chờ duyệt</option>
                    <option value="BI_TU_CHOI">Cần sửa lại</option>
                    <option value="VI_PHAM">Ẩn do vi phạm</option>
                    <option value="TAM_AN">Tạm ẩn</option>
                  </select>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  Hiển thị {filteredAllRooms.length}/{listings.length} phòng
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-left text-slate-600">
                      <th className="p-2.5">Mã</th>
                      <th className="p-2.5">Phòng trọ & Khu vực</th>
                      <th className="p-2.5">Miền / Tỉnh</th>
                      <th className="p-2.5">Giá thuê</th>
                      <th className="p-2.5">Chủ nhà</th>
                      <th className="p-2.5">Trạng thái</th>
                      <th className="p-2.5">Xử lý nhanh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAllRooms.map((r) => {
                      const st = ROOM_STATUS_LABELS[r.TrangThai] || { label: r.TrangThai, cls: 'bg-slate-100 text-slate-700' };
                      return (
                        <tr key={r.MaTin} className="hover:bg-slate-50/70">
                          <td className="p-2.5 font-mono font-bold text-slate-700">#{r.MaTin}</td>
                          <td className="p-2.5 max-w-[300px]">
                            <Link to={`/rooms/${r.MaTin}`} className="font-semibold text-slate-900 hover:text-[#0e3a2c] line-clamp-1">
                              {r.TieuDe}
                            </Link>
                            <span className="text-[11px] text-slate-500 block truncate">
                              {r.TenKhuVuc} · {r.DienTich} m² · {r.SoAnh} ảnh
                            </span>
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            <span className="font-medium text-slate-800">{r.TinhThanh || 'Hà Nội'}</span>
                            <span className="block text-[10.5px] text-slate-500">{REGION_LABELS[r.Mien] || 'Miền Bắc'}</span>
                          </td>
                          <td className="p-2.5 font-mono font-semibold text-[#0e3a2c] whitespace-nowrap">
                            {formatVndPrice(r.GiaThue)}
                          </td>
                          <td className="p-2.5">
                            <span className="font-medium text-slate-800 block">{r.TenChuTro}</span>
                            <span className="text-[11px] text-slate-500">{r.SdtChuTro || r.EmailChuTro}</span>
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${st.cls}`}>{st.label}</span>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                placeholder="Lý do ẩn/từ chối..."
                                value={reasonInputs[`room-${r.MaTin}`] || ''}
                                onChange={(e) => setReasonInputs((p) => ({ ...p, [`room-${r.MaTin}`]: e.target.value }))}
                                className="w-32 h-7 px-2 rounded border border-slate-300 text-[11px]"
                              />
                              {r.TrangThai !== 'DA_DUYET' ? (
                                <button
                                  type="button"
                                  onClick={() => handleModerateRoom(r.MaTin, 'APPROVE')}
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                                >
                                  Mở lại
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleModerateRoom(r.MaTin, 'HIDE_VIOLATION')}
                                  className="px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold"
                                >
                                  Ẩn vi phạm
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Báo cáo và khiếu nại */}
          {activeNav === 'reports' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Hồ sơ báo cáo thực tế & Khiếu nại ({reports.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Đối tượng có từ 3 báo cáo mở trở lên hoặc gắn cờ khẩn cấp sẽ tự động nổi lên đầu ca trực.
                </p>
              </div>

              {reports.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Chưa có báo cáo vi phạm nào.</p>
              ) : (
                <div className="space-y-3">
                  {reports.map((r) => (
                    <div
                      key={r.MaBaoCao}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        r.UuTienXuLy ? 'bg-rose-50/60 border-rose-300' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-700">Vụ #{r.MaBaoCao}</span>
                            {r.UuTienXuLy && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10.5px] font-bold">
                                ƯU TIÊN XỬ LÝ ({r.SoBaoCaoMoCungDoiTuong} phản ánh mở)
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                r.TrangThai === 'CHO_XU_LY'
                                  ? 'bg-amber-100 text-amber-800'
                                  : r.TrangThai === 'DA_XU_LY'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {r.TrangThai === 'CHO_XU_LY' ? 'Chờ xử lý' : r.TrangThai === 'DA_XU_LY' ? 'Đã xử lý' : 'Bác bỏ'}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900">{r.LyDo}</p>
                          <p className="text-xs text-slate-600">
                            Người gửi: <strong>{r.TenNguoiBaoCao}</strong> ({r.EmailNguoiBaoCao}) ·{' '}
                            {new Date(r.NgayTao).toLocaleString('vi-VN')}
                          </p>
                          {r.BangChung && (
                            <p className="text-xs text-slate-700 bg-slate-100 px-3 py-2 rounded-lg">
                              Ghi chú / Bằng chứng: {r.BangChung}
                            </p>
                          )}
                          {r.AnhBangChung && (
                            <button
                              type="button"
                              onClick={() => setZoomImage(r.AnhBangChung)}
                              className="text-xs font-semibold text-[#0e3a2c] underline"
                            >
                              Phóng to toàn bộ ảnh bằng chứng
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {r.LoaiDoiTuong === 'TINDANG' && (
                            <Link
                              to={`/rooms/${r.MaDoiTuong}`}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                            >
                              Xem phòng #{r.MaDoiTuong} {r.TenTinDang ? `· ${r.TenTinDang.slice(0, 28)}` : ''}
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleUrgentReport(r)}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                              r.MucDoKhan ? 'border-rose-400 bg-rose-100 text-rose-800' : 'border-slate-300 bg-white text-slate-600'
                            }`}
                          >
                            {r.MucDoKhan ? 'Bỏ khẩn' : 'Gắn khẩn cấp'}
                          </button>
                        </div>
                      </div>

                      {r.TrangThai === 'CHO_XU_LY' ? (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
                          <input
                            type="text"
                            placeholder="Ghi kết luận xử lý gửi lại người phản ánh..."
                            value={reasonInputs[`rep-${r.MaBaoCao}`] || ''}
                            onChange={(e) => setReasonInputs((p) => ({ ...p, [`rep-${r.MaBaoCao}`]: e.target.value }))}
                            className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleResolveReport(r.MaBaoCao, 'DA_XU_LY')}
                              className="h-9 px-3.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Xác nhận đã xử lý
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveReport(r.MaBaoCao, 'TU_CHOI')}
                              className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
                            >
                              Bác bỏ (chưa đủ căn cứ)
                            </button>
                          </div>
                        </div>
                      ) : (
                        r.GhiChuXuLy && <p className="text-xs text-emerald-800">Kết luận: {r.GhiChuXuLy}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Hồ sơ đăng ký chủ trọ */}
          {activeNav === 'landlords' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="font-display font-bold text-base text-slate-900">
                Xác minh hồ sơ đăng ký làm Chủ trọ ({landlordRequests.length})
              </h2>
              {landlordRequests.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Chưa có yêu cầu mở quyền chủ trọ mới.</p>
              ) : (
                <div className="space-y-3">
                  {landlordRequests.map((req) => (
                    <div key={req.MaYeuCau} className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            #{req.MaYeuCau} · {req.HoTenChuTro || req.HoTen} ({req.Email})
                          </p>
                          {req.HoTenChuTro && req.HoTenChuTro !== req.HoTen && (
                            <p className="text-xs text-slate-500">
                              Tên tài khoản trước đó: {req.HoTen} → Họ tên đăng ký trên CCCD: <strong>{req.HoTenChuTro}</strong>
                            </p>
                          )}
                          <p className="text-xs text-slate-600">
                            SĐT liên hệ: <strong>{req.SoDienThoaiLienHe || req.SoDienThoai || 'Chưa ghi'}</strong> · CCCD:{' '}
                            <strong className="font-mono">{req.SoCCCD || 'Chưa cung cấp'}</strong>
                          </p>
                          {req.DiaChiNhaTro && <p className="text-xs text-slate-600">Địa chỉ nhà cho thuê: {req.DiaChiNhaTro}</p>}
                          {req.GhiChu && <p className="text-xs text-slate-500">Ghi chú: {req.GhiChu}</p>}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            req.TrangThai === 'CHO_DUYET'
                              ? 'bg-amber-100 text-amber-800'
                              : req.TrangThai === 'DA_DUYET'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {req.TrangThai === 'CHO_DUYET' ? 'Chờ duyệt' : req.TrangThai === 'DA_DUYET' ? 'Đã cấp quyền' : 'Từ chối'}
                        </span>
                      </div>

                      {req.TrangThai === 'CHO_DUYET' && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
                          <input
                            type="text"
                            placeholder="Ghi lý do nếu từ chối (ví dụ: ảnh CCCD bị lóa, thiếu mặt sau...)"
                            value={reasonInputs[`ll-${req.MaYeuCau}`] || ''}
                            onChange={(e) => setReasonInputs((p) => ({ ...p, [`ll-${req.MaYeuCau}`]: e.target.value }))}
                            className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleLandlordDecision(req.MaYeuCau, 'APPROVE')}
                              className="h-9 px-3.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Cấp quyền chủ trọ
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLandlordDecision(req.MaYeuCau, 'REJECT')}
                              className="h-9 px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                            >
                              Từ chối / Yêu cầu bổ sung
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quản lý thành viên */}
          {activeNav === 'users' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Tìm họ tên, email, SĐT (giữ số 0 đầu) hoặc mã..."
                      className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="h-9 !py-0 px-3 rounded-lg border border-slate-300 text-xs"
                  >
                    <option value="">Mọi vai trò</option>
                    <option value="SINHVIEN">Người thuê / Sinh viên</option>
                    <option value="CHUTRO">Chủ nhà trọ</option>
                    <option value="QUANTRIVIEN">Quản trị viên</option>
                  </select>
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value)}
                    className="h-9 !py-0 px-3 rounded-lg border border-slate-300 text-xs"
                  >
                    <option value="">Mọi trạng thái</option>
                    <option value="HOAT_DONG">Đang hoạt động</option>
                    <option value="KHOA">Đang bị khóa</option>
                  </select>
                </div>
                <span className="text-xs text-slate-500">{filteredUsers.length} tài khoản</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-left text-slate-600">
                      <th className="p-2.5">Mã</th>
                      <th className="p-2.5">Họ tên & Tài khoản</th>
                      <th className="p-2.5">Số điện thoại</th>
                      <th className="p-2.5">Vai trò</th>
                      <th className="p-2.5">Trạng thái</th>
                      <th className="p-2.5">Khóa / Mở khóa (bắt buộc nêu lý do khi khóa)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.MaNguoiDung} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-bold">#{u.MaNguoiDung}</td>
                        <td className="p-2.5">
                          <p className="font-semibold text-slate-900">{u.HoTen}</p>
                          <p className="text-[11px] text-slate-500">
                            {u.Email} {u.TenDangNhap ? `· @${u.TenDangNhap}` : ''}
                          </p>
                        </td>
                        <td className="p-2.5 font-mono text-slate-700">{u.SoDienThoai || '—'}</td>
                        <td className="p-2.5">
                          <span className="font-medium text-slate-800">{ROLE_LABELS[u.VaiTro] || u.VaiTro}</span>
                          {u.VaiTro === 'CHUTRO' && (
                            <span className="block text-[10.5px] text-slate-500">{u.SoTinDang || 0} tin phòng</span>
                          )}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              u.TrangThai === 'KHOA' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {u.TrangThai === 'KHOA' ? 'Đang khóa' : 'Hoạt động'}
                          </span>
                          {u.GhiChuTrangThai && u.TrangThai === 'KHOA' && (
                            <span className="block text-[10.5px] text-rose-700 mt-0.5 max-w-[180px] truncate" title={u.GhiChuTrangThai}>
                              Lý do: {u.GhiChuTrangThai}
                            </span>
                          )}
                        </td>
                        <td className="p-2.5">
                          {u.MaNguoiDung === user?.MaNguoiDung ? (
                            <span className="text-[11px] text-slate-400">Đang trực ca</span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                placeholder="Lý do khóa / mở..."
                                value={reasonInputs[`user-${u.MaNguoiDung}`] || ''}
                                onChange={(e) => setReasonInputs((p) => ({ ...p, [`user-${u.MaNguoiDung}`]: e.target.value }))}
                                className="w-40 h-8 px-2.5 rounded border border-slate-300 text-xs"
                              />
                              {u.TrangThai === 'KHOA' ? (
                                <button
                                  type="button"
                                  onClick={() => handleUserStatus(u, 'HOAT_DONG')}
                                  className="h-8 px-2.5 rounded bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  <Unlock className="w-3 h-3" /> Mở khóa
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleUserStatus(u, 'KHOA')}
                                  className="h-8 px-2.5 rounded bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  <Lock className="w-3 h-3" /> Khóa
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Danh mục trường đại học 3 miền */}
          {activeNav === 'universities' && (
            <div className="space-y-4">
              <form onSubmit={handleAddUniversity} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#0e3a2c]" /> Thêm trường đại học / học viện mới
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Mã viết tắt (VD: HUST)"
                    value={newUni.maVietTat}
                    onChange={(e) => setNewUni((p) => ({ ...p, maVietTat: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Tên trường đại học / học viện"
                    value={newUni.tenTruong}
                    onChange={(e) => setNewUni((p) => ({ ...p, tenTruong: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300 lg:col-span-2"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Tỉnh / Thành phố"
                    value={newUni.tinhThanh}
                    onChange={(e) => setNewUni((p) => ({ ...p, tinhThanh: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300"
                  />
                  <select
                    value={newUni.mien}
                    onChange={(e) => setNewUni((p) => ({ ...p, mien: e.target.value }))}
                    className="h-9 !py-0 px-3 rounded-lg border border-slate-300"
                  >
                    <option value="BAC">Miền Bắc</option>
                    <option value="TRUNG">Miền Trung</option>
                    <option value="NAM">Miền Nam</option>
                  </select>
                  <button type="submit" className="h-9 px-4 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                    Thêm trường
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newUni.noiTruBatBuoc}
                    onChange={(e) =>
                      setNewUni((p) => ({
                        ...p,
                        noiTruBatBuoc: e.target.checked,
                        loaiTruong: e.target.checked ? 'QUAN_DOI' : 'DAN_SU',
                      }))
                    }
                    className="accent-[#0e3a2c]"
                  />
                  <span>Trường Quân đội / Công an quy định ở nội trú 100% trong trường (không thuê trọ bên ngoài)</span>
                </label>
              </form>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative flex-1 min-w-[220px] max-w-sm">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={uniSearch}
                        onChange={(e) => setUniSearch(e.target.value)}
                        placeholder="Tìm tên trường, mã viết tắt, tỉnh thành..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <select
                      value={uniRegionFilter}
                      onChange={(e) => setUniRegionFilter(e.target.value)}
                      className="h-9 !py-0 px-3 rounded-lg border border-slate-300 text-xs"
                    >
                      <option value="">Tất cả 3 miền ({universities.length})</option>
                      <option value="BAC">Miền Bắc</option>
                      <option value="TRUNG">Miền Trung</option>
                      <option value="NAM">Miền Nam</option>
                    </select>
                    <select
                      value={uniBoardingFilter}
                      onChange={(e) => setUniBoardingFilter(e.target.value)}
                      className="h-9 !py-0 px-3 rounded-lg border border-slate-300 text-xs"
                    >
                      <option value="">Mọi chế độ cư trú</option>
                      <option value="0">Trường dân sự (Có thuê trọ ngoài)</option>
                      <option value="1">Trường Quân đội / Công an (Ở nội trú)</option>
                    </select>
                  </div>
                  <span className="text-xs text-slate-500">{filteredUniversities.length} trường</span>
                </div>

                <div className="overflow-x-auto max-h-[520px]">
                  <table className="w-full text-xs border-collapse min-w-[760px]">
                    <thead className="sticky top-0 bg-slate-50 border-y border-slate-200 text-left text-slate-600">
                      <tr>
                        <th className="p-2.5">Mã</th>
                        <th className="p-2.5">Trường đại học / Học viện</th>
                        <th className="p-2.5">Miền & Tỉnh</th>
                        <th className="p-2.5">Quy định chỗ ở</th>
                        <th className="p-2.5">Đổi quy định</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUniversities.map((u) => (
                        <tr key={u.MaTruong} className="hover:bg-slate-50">
                          <td className="p-2.5 font-mono font-semibold text-slate-700">
                            {String(u.MaVietTat || '').replace(/_/g, ' ')}
                          </td>
                          <td className="p-2.5">
                            <p className="font-semibold text-slate-900">{u.TenTruong}</p>
                            <p className="text-[11px] text-slate-500">{u.CoSo} · {u.DiaChi}</p>
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            <span className="font-medium text-slate-800">{u.TinhThanh}</span>
                            <span className="block text-[10.5px] text-slate-500">{REGION_LABELS[u.Mien] || u.Mien}</span>
                          </td>
                          <td className="p-2.5">
                            {u.NoiTruBatBuoc ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                                Ở nội trú bắt buộc (Không có trọ thuê)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                                Có tìm trọ quanh trường
                              </span>
                            )}
                          </td>
                          <td className="p-2.5">
                            <button
                              type="button"
                              onClick={() => handleToggleBoardingSchool(u)}
                              className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                            >
                              {u.NoiTruBatBuoc ? 'Chuyển sang Dân sự' : 'Đặt Nội trú bắt buộc'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Khu vực và điểm ngập */}
          {activeNav === 'areas' && (
            <div className="space-y-4">
              <form onSubmit={handleAddArea} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-display font-bold text-sm text-slate-900">Thêm khu vực cho thuê mới</h2>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Tên khu vực / phường"
                    value={newArea.tenKhuVuc}
                    onChange={(e) => setNewArea((p) => ({ ...p, tenKhuVuc: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Quận / Huyện / TP"
                    value={newArea.quanHuyen}
                    onChange={(e) => setNewArea((p) => ({ ...p, quanHuyen: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Tỉnh / Thành phố (VD: Gia Lai)"
                    value={newArea.tinhThanh}
                    onChange={(e) => setNewArea((p) => ({ ...p, tinhThanh: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300"
                  />
                  <select
                    value={newArea.mien}
                    onChange={(e) => setNewArea((p) => ({ ...p, mien: e.target.value }))}
                    className="h-9 !py-0 px-3 rounded-lg border border-slate-300"
                  >
                    <option value="BAC">Miền Bắc</option>
                    <option value="TRUNG">Miền Trung</option>
                    <option value="NAM">Miền Nam</option>
                  </select>
                  <button type="submit" className="h-9 px-4 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                    Lưu khu vực
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-sm text-slate-900">Khu vực đang quản lý ({areas.length})</h3>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {areas.map((a) => (
                      <div key={a.MaKhuVuc} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <strong className="text-slate-900">{a.TenKhuVuc}</strong>
                          <span className="block text-slate-500">
                            {a.QuanHuyen}, {a.TinhThanh} · {REGION_LABELS[a.Mien] || 'Miền Bắc'}
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-[#0e3a2c]">{a.SoPhongDangMo || 0} phòng</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-sm text-slate-900">Điểm từng ghi nhận ngập ({floodPoints.length})</h3>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {floodPoints.map((fp) => (
                      <div key={fp.MaDiemNgap} className="py-2.5 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <strong className="text-slate-900">{fp.TenDiemNgap}</strong>
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">{fp.MucDoNgap}</span>
                        </div>
                        <p className="text-slate-600">{fp.MoTa}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Quản lý mã giảm giá */}
          {activeNav === 'vouchers' && (() => {
            const approvedPublicRooms = listings.filter((r) => r.TrangThai === 'DA_DUYET');
            const filteredPickerRooms = approvedPublicRooms.filter((r) => {
              if (voucherRoomRegion && r.Mien !== voucherRoomRegion) return false;
              if (voucherRoomArea && String(r.MaKhuVuc) !== String(voucherRoomArea)) return false;
              return true;
            });

            return (
              <div className="space-y-4">
                <form onSubmit={handleSaveVoucher} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                        <Tag className="w-4 h-4 text-[#0e3a2c]" />
                        <span>
                          {voucherForm.id
                            ? `Đang cập nhật mã ${voucherForm.maCode} (Sửa mức giảm, số lượng & phòng áp dụng)`
                            : 'Tạo mã giảm giá tiền thuê tháng đầu mới'}
                        </span>
                      </h2>
                      <p className="text-xs text-slate-500">
                        Thiết lập giảm theo % hoặc số tiền cố định, cấp số lượng và tick chọn các phòng trọ / khu vực được hưởng mã.
                      </p>
                    </div>
                    {voucherForm.id && (
                      <button
                        type="button"
                        onClick={resetVoucherForm}
                        className="h-8 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Hủy sửa · Chuyển sang tạo mới
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Mã giảm giá (Code)</label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        placeholder="VD: TANSV2026"
                        value={voucherForm.maCode}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, maCode: e.target.value.toUpperCase() }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono uppercase"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">Tên chương trình hiển thị cho sinh viên</label>
                      <input
                        type="text"
                        required
                        placeholder="VD: Giảm 250.000 đ tiền thuê tháng đầu khu Cầu Giấy & Nhổn"
                        value={voucherForm.tenUuDai}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, tenUuDai: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Nguồn tài trợ</label>
                      <select
                        value={voucherForm.benTaiTro}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, benTaiTro: e.target.value }))}
                        className="w-full h-9 !py-0 px-3 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="NEN_TANG">SafeStay hỗ trợ tháng đầu</option>
                        <option value="CHUTRO">Chủ trọ giảm trực tiếp</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Hình thức giảm</label>
                      <select
                        value={voucherForm.loaiGiam}
                        onChange={(e) =>
                          setVoucherForm((p) => ({
                            ...p,
                            loaiGiam: e.target.value,
                            giaTriGiam: e.target.value === 'PHAN_TRAM' ? '15' : '200000',
                          }))
                        }
                        className="w-full h-9 !py-0 px-3 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="SO_TIEN">Giảm tiền mặt trực tiếp (VNĐ)</option>
                        <option value="PHAN_TRAM">Giảm theo phần trăm (%)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        {voucherForm.loaiGiam === 'PHAN_TRAM' ? 'Mức giảm (%)' : 'Số tiền giảm (VNĐ)'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={voucherForm.loaiGiam === 'PHAN_TRAM' ? 100 : 10000000}
                        value={voucherForm.giaTriGiam}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, giaTriGiam: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Giảm tối đa (VNĐ, nếu theo %)
                      </label>
                      <input
                        type="number"
                        disabled={voucherForm.loaiGiam !== 'PHAN_TRAM'}
                        placeholder={voucherForm.loaiGiam === 'PHAN_TRAM' ? 'VD: 300000' : 'Không dùng cho tiền mặt'}
                        value={voucherForm.giamToiDa}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, giamToiDa: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Số lượng phát hành</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={voucherForm.tongSoSuat}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, tongSoSuat: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold text-[#0e3a2c]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Thời gian giữ mã (giờ)</label>
                      <input
                        type="number"
                        min={1}
                        max={168}
                        value={voucherForm.thoiGianGiuGio}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, thoiGianGiuGio: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Hạn áp dụng đến ngày</label>
                      <input
                        type="date"
                        required
                        value={voucherForm.ketThucNgay}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, ketThucNgay: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">Ghi chú điều kiện (tuỳ chọn)</label>
                      <input
                        type="text"
                        placeholder="VD: Áp dụng cho hợp đồng thuê từ 6 tháng trở lên, trừ vào tiền phòng tháng đầu..."
                        value={voucherForm.moTaDieuKien}
                        onChange={(e) => setVoucherForm((p) => ({ ...p, moTaDieuKien: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">
                        Chọn phòng trọ áp dụng ({voucherForm.roomIds.length} phòng đã chọn)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={voucherRoomRegion}
                          onChange={(e) => {
                            setVoucherRoomRegion(e.target.value);
                            setVoucherRoomArea('');
                          }}
                          className="h-8 !py-0 px-2.5 rounded border border-slate-300 bg-white"
                        >
                          <option value="">Tất cả 3 miền</option>
                          <option value="BAC">Miền Bắc</option>
                          <option value="TRUNG">Miền Trung</option>
                          <option value="NAM">Miền Nam</option>
                        </select>
                        <select
                          value={voucherRoomArea}
                          onChange={(e) => setVoucherRoomArea(e.target.value)}
                          className="h-8 !py-0 px-2.5 rounded border border-slate-300 bg-white max-w-[220px]"
                        >
                          <option value="">Tất cả khu vực</option>
                          {areas
                            .filter((a) => !voucherRoomRegion || a.Mien === voucherRoomRegion)
                            .map((a) => (
                              <option key={a.MaKhuVuc} value={a.MaKhuVuc}>
                                {a.TenKhuVuc} ({a.TinhThanh})
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setVoucherForm((prev) => ({
                              ...prev,
                              roomIds: [...new Set([...prev.roomIds, ...filteredPickerRooms.map((r) => r.MaTin)])],
                            }))
                          }
                          className="h-8 px-2.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 font-semibold"
                        >
                          + Chọn hết đang lọc ({filteredPickerRooms.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoucherForm((prev) => ({ ...prev, roomIds: [] }))}
                          className="h-8 px-2.5 rounded bg-white border border-slate-300 text-slate-600 font-semibold"
                        >
                          Bỏ chọn hết
                        </button>
                      </div>
                    </div>

                    <div className="max-h-48 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                      {filteredPickerRooms.map((r) => {
                        const checked = voucherForm.roomIds.includes(r.MaTin);
                        return (
                          <label
                            key={r.MaTin}
                            className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer ${
                              checked ? 'bg-emerald-50/80 border-emerald-400' : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleVoucherRoom(r.MaTin)}
                              className="mt-0.5 rounded"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-slate-900 truncate">
                                #{r.MaTin} · {r.TieuDe}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {r.TenKhuVuc} · {r.TinhThanh} · <span className="font-mono text-[#0e3a2c]">{formatVndPrice(r.GiaThue)}</span>
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="submit"
                      className="h-10 px-5 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{voucherForm.id ? 'Lưu cập nhật mã giảm giá' : 'Tạo mã & Mở áp dụng ngay'}</span>
                    </button>
                  </div>
                </form>

                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-slate-900">
                      Danh sách mã giảm giá đang quản lý ({campaigns.length})
                    </h3>
                    <Link
                      to="/vouchers"
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[#0e3a2c] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Xem trang Mã giảm giá bên sinh viên</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="space-y-3">
                    {campaigns.map((c) => {
                      const remaining = Math.max(0, Number(c.TongSoSuat || 0) - Number(c.SoSuatDaGiu || 0));
                      const discountText =
                        c.LoaiGiam === 'PHAN_TRAM'
                          ? `Giảm ${c.GiaTriGiam}%${c.GiamToiDa ? ` (tối đa ${formatVndPrice(c.GiamToiDa)})` : ''}`
                          : `Giảm ${formatVndPrice(c.GiaTriGiam)}`;
                      const distinctAreas = Array.from(
                        new Set((c.appliedRooms || []).map((rm) => `${rm.TenKhuVuc} (${rm.TinhThanh})`).filter(Boolean))
                      );

                      return (
                        <div key={c.MaUuDai} className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-0.5 rounded bg-[#0e3a2c] text-[#c4f26a] font-mono font-bold text-xs">
                                  {c.MaCode}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                                  {discountText}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                                  {CAMPAIGN_STATUS_LABELS[c.TrangThai] || c.TrangThai}
                                </span>
                              </div>
                              <p className="font-bold text-sm text-slate-900">{c.TenUuDai}</p>
                              <p className="text-slate-600">
                                Số lượng: <strong>Còn lại {remaining}/{c.TongSoSuat}</strong> (Đang giữ: {c.SoSuatDaGiu} · Đã đối soát dùng: {c.SoSuatDaDung || 0}) · Hạn:{' '}
                                <strong>{c.KetThucLuc ? new Date(c.KetThucLuc).toLocaleDateString('vi-VN') : '—'}</strong>
                              </p>
                              <p className="text-slate-500">
                                Áp dụng cho <strong>{(c.appliedRooms || []).length} nhà trọ</strong>
                                {distinctAreas.length > 0 ? ` tại: ${distinctAreas.join(' · ')}` : ''}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickGrantQuota(c.MaUuDai, 5)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100"
                                title="Cấp thêm 5 lượt"
                              >
                                +5
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickGrantQuota(c.MaUuDai, 10)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100"
                                title="Cấp thêm 10 lượt"
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditVoucher(c)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Sửa / Cấp SL
                              </button>
                              {c.TrangThai !== 'DANG_HOAT_DONG' ? (
                                <button
                                  type="button"
                                  onClick={() => handleCampaignStatus(c.MaUuDai, 'DANG_HOAT_DONG')}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                                >
                                  Mở chạy
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleCampaignStatus(c.MaUuDai, 'TAM_DUNG')}
                                  className="px-2.5 py-1.5 rounded-lg border border-amber-400 bg-amber-50 text-amber-900 font-semibold"
                                >
                                  Tạm dừng
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteVoucher(c)}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-300 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Xóa
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {disputes.length > 0 && (
                    <div className="pt-4 border-t border-slate-200 space-y-2">
                      <h3 className="font-bold text-sm text-rose-800">Hồ sơ đối chiếu ưu đãi đang vướng ({disputes.length})</h3>
                      {disputes.map((d) => (
                        <div key={d.MaYeuCau} className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs">
                          Hồ sơ #{d.MaYeuCau} · Phòng #{d.MaTin} · Ghi chú: {d.GhiChuTranhChap || 'Đang chờ xác minh'}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Cấu hình Gemini và kho tri thức */}
          {activeNav === 'knowledge' && (
            <div className="space-y-4">
              <form onSubmit={handleSaveGeminiConfig} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#0e3a2c]" />
                      <span>Gắn Google Gemini API Key (Chatbot cảm xúc tự nhiên)</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          googleKeyActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {googleKeyActive
                          ? `Đang bật (${googleConfigInfo.maskedKey})`
                          : 'Chưa gắn key — đang dùng kịch bản nội bộ'}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-600">
                      Dán mã key từ Google AI Studio (<code className="font-mono">AIza...</code>) vào ô dưới đây để ghi thẳng vào{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">backend/src/config/gemini.js</code> và kích hoạt tức thì, hoặc mở trực tiếp file đó để sửa.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncTrainingFile}
                    className="h-9 px-3.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Đồng bộ File Train vào SQL</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                  <div className="md:col-span-6">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Google Gemini API Key {googleKeyActive ? `(Đang lưu: ${googleConfigInfo.maskedKey})` : '(Bắt đầu bằng AIza...)'}
                    </label>
                    <input
                      type="password"
                      value={geminiForm.apiKey}
                      onChange={(e) => setGeminiForm((p) => ({ ...p, apiKey: e.target.value }))}
                      placeholder={
                        googleKeyActive
                          ? 'Nhập key mới nếu muốn thay thế key hiện tại...'
                          : 'Dán mã AIzaSy... từ aistudio.google.com/apikey'
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block font-semibold text-slate-700 mb-1">Model Gemini</label>
                    <select
                      value={geminiForm.model}
                      onChange={(e) => setGeminiForm((p) => ({ ...p, model: e.target.value }))}
                      className="w-full h-9 !py-0 px-3 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="gemini-2.5-flash">gemini-2.5-flash (Khuyến nghị)</option>
                      <option value="gemini-2.0-flash">gemini-2.0-flash (Nhanh, ổn định)</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Độ cảm xúc ({geminiForm.temperature})
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0.1"
                      max="1"
                      value={geminiForm.temperature}
                      onChange={(e) => setGeminiForm((p) => ({ ...p, temperature: e.target.value }))}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold"
                  >
                    Lưu & Kích hoạt Gemini Key
                  </button>
                  <button
                    type="button"
                    disabled={geminiTesting}
                    onClick={handleTestGeminiConnection}
                    className="h-9 px-4 rounded-lg bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold"
                  >
                    {geminiTesting ? 'Đang gọi thử Gemini...' : 'Test thử câu trả lời cảm xúc'}
                  </button>
                </div>

                {geminiTestReply && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-slate-800 space-y-1">
                    <strong className="text-emerald-900 block">Phản hồi thực tế từ Google Gemini:</strong>
                    <p className="whitespace-pre-line leading-relaxed">{geminiTestReply}</p>
                  </div>
                )}
              </form>

              <form onSubmit={handleSaveKnowledge} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-display font-bold text-sm text-slate-900">
                  {kbForm.id ? `Đang sửa bài hướng dẫn #${kbForm.id}` : 'Thêm bài hướng dẫn mới cho Chatbot học'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <input
                    type="text"
                    placeholder="Chủ đề (VD: AN_TOAN_COC)"
                    value={kbForm.chuDe}
                    onChange={(e) => setKbForm((p) => ({ ...p, chuDe: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Tiêu đề bài hướng dẫn"
                    value={kbForm.tieuDe}
                    onChange={(e) => setKbForm((p) => ({ ...p, tieuDe: e.target.value }))}
                    className="h-9 px-3 rounded-lg border border-slate-300 sm:col-span-2"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Nội dung thực tế để Chatbot dùng khi tư vấn sinh viên..."
                  value={kbForm.noiDung}
                  onChange={(e) => setKbForm((p) => ({ ...p, noiDung: e.target.value }))}
                  className="w-full p-3 rounded-lg border border-slate-300 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Từ khóa liên quan (cách nhau bởi dấu phẩy)"
                    value={kbForm.tuKhoa}
                    onChange={(e) => setKbForm((p) => ({ ...p, tuKhoa: e.target.value }))}
                    className="flex-1 min-w-[220px] h-9 px-3 rounded-lg border border-slate-300 text-xs"
                  />
                  <div className="flex gap-2">
                    {kbForm.id && (
                      <button
                        type="button"
                        onClick={() => setKbForm({ id: null, chuDe: 'HUONG_DAN_THUE', tieuDe: '', noiDung: '', tuKhoa: '' })}
                        className="h-9 px-3.5 rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        Hủy sửa
                      </button>
                    )}
                    <button type="submit" className="h-9 px-4 rounded-lg bg-[#0e3a2c] text-white text-xs font-semibold">
                      {kbForm.id ? 'Cập nhật bài' : 'Lưu vào Kho tri thức'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-display font-bold text-sm text-slate-900">Danh sách mục tri thức hiện có ({knowledge.length})</h3>
                <div className="divide-y divide-slate-100">
                  {knowledge.map((art) => (
                    <div key={art.MaTriThuc} className="py-3 flex flex-wrap items-start justify-between gap-3 text-xs">
                      <div className="space-y-1 max-w-3xl">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-500">#{art.MaTriThuc}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">{art.ChuDe}</span>
                          <strong className="text-slate-900 text-sm">{art.TieuDe}</strong>
                          {!art.KichHoat && (
                            <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-600">Đang ẩn</span>
                          )}
                        </div>
                        <p className="text-slate-600 leading-relaxed">{art.NoiDung}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setKbForm({
                              id: art.MaTriThuc,
                              chuDe: art.ChuDe,
                              tieuDe: art.TieuDe,
                              noiDung: art.NoiDung,
                              tuKhoa: art.TuKhoa || '',
                            })
                          }
                          className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 font-semibold"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleKnowledge(art)}
                          className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 font-semibold"
                        >
                          {art.KichHoat ? 'Ẩn bài' : 'Bật lại'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Thiết lập hạn mức hệ thống */}
          {activeNav === 'configs' && (() => {
            const grouped = {};
            for (const cfg of configs) {
              const meta = CONFIG_HUMAN_META[cfg.MaCauHinh];
              const grp = meta?.group || 'Tham số vận hành khác';
              if (!grouped[grp]) grouped[grp] = [];
              grouped[grp].push({
                ...cfg,
                humanTitle: meta?.title || cfg.MoTa || cfg.MaCauHinh,
                humanDesc: meta?.desc || cfg.MoTa || '',
                unit: meta?.unit || '',
              });
            }

            return (
              <form onSubmit={handleSaveConfigs} className="space-y-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900">Thiết lập hạn mức & quy định vận hành</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Điều chỉnh thời hạn tin đăng, số lượt hỏi tư vấn trong ngày, thời gian giữ mã giảm giá và tỷ trọng ghép bạn cùng phòng.
                    </p>
                  </div>
                  <button type="submit" className="h-9 px-4 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold">
                    Lưu thiết lập
                  </button>
                </div>

                {CONFIG_GROUP_ORDER.filter((g) => grouped[g]?.length > 0).map((grpName) => (
                  <div key={grpName} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <h3 className="font-display font-bold text-sm text-[#0e3a2c] border-b border-slate-100 pb-2">
                      {grpName}
                    </h3>
                    <div className="divide-y divide-slate-100 text-xs">
                      {grouped[grpName].map((item) => (
                        <div key={item.MaCauHinh} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5 max-w-2xl">
                            <p className="font-semibold text-[13.5px] text-slate-900">{item.humanTitle}</p>
                            {item.humanDesc && <p className="text-slate-500 leading-relaxed">{item.humanDesc}</p>}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <input
                              type="number"
                              min={1}
                              value={draftConfigs[item.MaCauHinh] ?? ''}
                              onChange={(e) => setDraftConfigs((p) => ({ ...p, [item.MaCauHinh]: e.target.value }))}
                              className="w-28 h-9 px-3 rounded-lg border border-slate-300 font-mono font-semibold text-right text-slate-900"
                            />
                            {item.unit && (
                              <span className="w-20 text-[11.5px] text-slate-500 font-medium">
                                {item.unit}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </form>
            );
          })()}

          {/* Nhật ký thao tác */}
          {activeNav === 'logs' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="font-display font-bold text-base text-slate-900">
                Nhật ký bàn giao ca & lịch sử thao tác ({auditLogs.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[680px]">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-left text-slate-600">
                      <th className="p-2.5">Thời điểm</th>
                      <th className="p-2.5">Người thao tác</th>
                      <th className="p-2.5">Đối tượng</th>
                      <th className="p-2.5">Chuyển trạng thái</th>
                      <th className="p-2.5">Lý do / Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((log, idx) => (
                      <tr key={log.MaLichSu || idx} className="hover:bg-slate-50">
                        <td className="p-2.5 whitespace-nowrap text-slate-500">
                          {new Date(log.NgayTao).toLocaleString('vi-VN')}
                        </td>
                        <td className="p-2.5 font-semibold text-slate-900">
                          {log.TenNguoiThucHien || `QTV #${log.NguoiThucHien}`}
                        </td>
                        <td className="p-2.5 font-mono">
                          {log.LoaiDoiTuong} #{log.MaDoiTuong}
                        </td>
                        <td className="p-2.5 font-mono">
                          {log.TrangThaiCu || '—'} → <strong>{log.TrangThaiMoi}</strong>
                        </td>
                        <td className="p-2.5 text-slate-600">{log.LyDo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {zoomImage && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setZoomImage(null)}>
          <div className="relative max-w-3xl max-h-[90vh] bg-white rounded-2xl p-3 overflow-auto" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="mb-2 px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              Đóng ảnh
            </button>
            <img src={zoomImage} alt="Bằng chứng phản ánh" className="max-w-full h-auto rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
