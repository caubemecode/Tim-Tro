

function publicListingSqlCondition(alias = 't') {
  return `(${alias}.TrangThai = 'DA_DUYET' AND ${alias}.PhongTrong = 1 AND (${alias}.NgayHetHan IS NULL OR ${alias}.NgayHetHan > GETDATE()))`;
}

function isListingPubliclyAvailable(room, now = new Date()) {
  if (!room) return false;
  if (room.TrangThai !== 'DA_DUYET') return false;
  if (!room.PhongTrong) return false;
  if (room.NgayHetHan && new Date(room.NgayHetHan) <= now) return false;
  return true;
}

function canViewListing(room, user = null, hasExistingTenantRecord = false) {
  if (!room) return false;
  if (isListingPubliclyAvailable(room)) return true;
  if (user && user.VaiTro === 'QUANTRIVIEN') return true;
  if (user && Number(user.MaNguoiDung || user.userId) === Number(room.MaChutro)) return true;
  if (hasExistingTenantRecord) return true;
  return false;
}

function getListingAvailabilityStatus(room, now = new Date()) {
  if (!room) return { code: 'NOT_FOUND', label: 'Không tìm thấy tin' };
  if (room.TrangThai === 'NHAP') return { code: 'DRAFT', label: 'Bản nháp' };
  if (room.TrangThai === 'CHO_DUYET') return { code: 'PENDING', label: 'Đang chờ duyệt' };
  if (room.TrangThai === 'TU_CHOI' || room.TrangThai === 'BI_TU_CHOI') return { code: 'REJECTED', label: 'Bị từ chối' };
  if (room.TrangThai === 'TAM_AN') return { code: 'HIDDEN', label: 'Đang tạm ẩn' };
  if (room.TrangThai === 'VI_PHAM') return { code: 'VIOLATION', label: 'Ngừng hiển thị do vi phạm' };
  if (room.NgayHetHan && new Date(room.NgayHetHan) <= now) return { code: 'EXPIRED', label: 'Hết hạn hiển thị' };
  if (!room.PhongTrong) return { code: 'OUT_OF_STOCK', label: 'Đã hết phòng' };
  return { code: 'AVAILABLE', label: 'Còn phòng' };
}

module.exports = {
  publicListingSqlCondition,
  isListingPubliclyAvailable,
  canViewListing,
  getListingAvailabilityStatus,
};
