/**
 * DANH MỤC TRƯỜNG ĐẠI HỌC & HỌC VIỆN VIỆT NAM THEO 3 MIỀN (BẮC - TRUNG - NAM)
 * - NoiTruBatBuoc = true: Các trường Quân đội / Công an quy định học viên ở nội trú tập trung
 *   trong doanh trại/ký túc xá của trường -> không phát sinh phòng trọ thuê ngoài.
 * - Các trường có sẵn MaTruong 1..6 giữ nguyên mã viết tắt để tương thích toàn bộ dữ liệu cũ.
 */

const VIETNAM_UNIVERSITIES = [
  // =====================================================================
  // I. MIỀN BẮC (HÀ NỘI & CÁC TỈNH PHÍA BẮC)
  // =====================================================================
  { code: 'HaUI_CS1', name: 'Đại học Công nghiệp Hà Nội', campus: 'Cơ sở 1 - Nhổn', address: 'Số 298 Cầu Diễn, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0537, lng: 105.7351, type: 'DAN_SU', boardingOnly: false },
  { code: 'HaUI_CS2', name: 'Đại học Công nghiệp Hà Nội', campus: 'Cơ sở 2 - Tây Tựu', address: 'Phường Tây Tựu, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0668, lng: 105.7218, type: 'DAN_SU', boardingOnly: false },
  { code: 'TMU', name: 'Đại học Thương mại', campus: 'Cơ sở Mai Dịch', address: 'Số 79 Hồ Tùng Mậu, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0369, lng: 105.7746, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNU_UET', name: 'ĐH Công nghệ - ĐHQGHN', campus: 'Xuân Thủy', address: 'Số 144 Xuân Thủy, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0376, lng: 105.7824, type: 'DAN_SU', boardingOnly: false },
  { code: 'HVCS', name: 'Học viện Cảnh sát Nhân dân', campus: 'Cổ Nhuế 2', address: 'Phường Cổ Nhuế 2, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0694, lng: 105.7732, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên Học viện Cảnh sát Nhân dân ở nội trú tập trung 100% tại doanh trại nhà trường, không thuê trọ bên ngoài.' },
  { code: 'HUMG', name: 'Đại học Mỏ - Địa chất', campus: 'Đức Thắng', address: 'Số 18 Phố Viên, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0722, lng: 105.7739, type: 'DAN_SU', boardingOnly: false },

  // Các trường trọng điểm khác tại Hà Nội
  { code: 'HUST', name: 'Đại học Bách khoa Hà Nội', campus: 'Bách Khoa', address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0051, lng: 105.8432, type: 'DAN_SU', boardingOnly: false },
  { code: 'NEU', name: 'Đại học Kinh tế Quốc dân', campus: 'Đồng Tâm', address: 'Số 207 Giải Phóng, Hai Bà Trưng, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9997, lng: 105.8427, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUCE', name: 'Đại học Xây dựng Hà Nội', campus: 'Giải Phóng', address: 'Số 55 Giải Phóng, Hai Bà Trưng, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0033, lng: 105.8422, type: 'DAN_SU', boardingOnly: false },
  { code: 'FTU_HN', name: 'Đại học Ngoại thương', campus: 'Cơ sở Hà Nội', address: 'Số 91 Chùa Láng, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0231, lng: 105.8055, type: 'DAN_SU', boardingOnly: false },
  { code: 'DAV', name: 'Học viện Ngoại giao', campus: 'Chùa Láng', address: 'Số 69 Chùa Láng, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0222, lng: 105.8065, type: 'DAN_SU', boardingOnly: false },
  { code: 'HNUE', name: 'Đại học Sư phạm Hà Nội', campus: 'Xuân Thủy', address: 'Số 136 Xuân Thủy, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0372, lng: 105.7839, type: 'DAN_SU', boardingOnly: false },
  { code: 'AJC', name: 'Học viện Báo chí và Tuyên truyền', campus: 'Cầu Giấy', address: 'Số 36 Xuân Thủy, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0368, lng: 105.7876, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNU_ULIS', name: 'ĐH Ngoại ngữ - ĐHQGHN', campus: 'Phạm Văn Đồng', address: 'Số 2 Phạm Văn Đồng, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0414, lng: 105.7812, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNU_USSH', name: 'ĐH Khoa học Xã hội và Nhân văn - ĐHQGHN', campus: 'Thanh Xuân', address: 'Số 336 Nguyễn Trãi, Thanh Xuân, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9952, lng: 105.8084, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNU_HUS', name: 'ĐH Khoa học Tự nhiên - ĐHQGHN', campus: 'Thanh Xuân', address: 'Số 334 Nguyễn Trãi, Thanh Xuân, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9958, lng: 105.8079, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNU_UEB', name: 'ĐH Kinh tế - ĐHQGHN', campus: 'Xuân Thủy', address: 'Số 144 Xuân Thủy, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0381, lng: 105.7819, type: 'DAN_SU', boardingOnly: false },
  { code: 'UTC', name: 'Đại học Giao thông Vận tải', campus: 'Cầu Giấy', address: 'Số 3 Cầu Giấy, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0282, lng: 105.8034, type: 'DAN_SU', boardingOnly: false },
  { code: 'TLU', name: 'Đại học Thủy lợi', campus: 'Tây Sơn', address: 'Số 175 Tây Sơn, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0074, lng: 105.8247, type: 'DAN_SU', boardingOnly: false },
  { code: 'BA', name: 'Học viện Ngân hàng', campus: 'Chùa Bộc', address: 'Số 12 Chùa Bộc, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0091, lng: 105.8286, type: 'DAN_SU', boardingOnly: false },
  { code: 'TUU', name: 'Đại học Công đoàn', campus: 'Tây Sơn', address: 'Số 169 Tây Sơn, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0085, lng: 105.8252, type: 'DAN_SU', boardingOnly: false },
  { code: 'HLU', name: 'Đại học Luật Hà Nội', campus: 'Nguyễn Chí Thanh', address: 'Số 87 Nguyễn Chí Thanh, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0189, lng: 105.8091, type: 'DAN_SU', boardingOnly: false },
  { code: 'HMU', name: 'Đại học Y Hà Nội', campus: 'Tôn Thất Tùng', address: 'Số 1 Tôn Thất Tùng, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0029, lng: 105.8305, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUP', name: 'Đại học Dược Hà Nội', campus: 'Lê Thánh Tông', address: 'Số 13-15 Lê Thánh Tông, Hoàn Kiếm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0235, lng: 105.8588, type: 'DAN_SU', boardingOnly: false },
  { code: 'AOF', name: 'Học viện Tài chính', campus: 'Đức Thắng', address: 'Số 58 Lê Văn Hiến, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0766, lng: 105.7759, type: 'DAN_SU', boardingOnly: false },
  { code: 'EPU', name: 'Đại học Điện lực', campus: 'Hoàng Quốc Việt', address: 'Số 235 Hoàng Quốc Việt, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0465, lng: 105.7852, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUNRE', name: 'Đại học Tài nguyên và Môi trường Hà Nội', campus: 'Phú Diễn', address: 'Số 41A Phú Diễn, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0472, lng: 105.7592, type: 'DAN_SU', boardingOnly: false },
  { code: 'PTIT_HN', name: 'Học viện Công nghệ Bưu chính Viễn thông', campus: 'Hà Đông', address: 'Km10 Nguyễn Trãi, Hà Đông, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9806, lng: 105.7879, type: 'DAN_SU', boardingOnly: false },
  { code: 'HAU', name: 'Đại học Kiến trúc Hà Nội', campus: 'Hà Đông', address: 'Km10 Nguyễn Trãi, Hà Đông, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9809, lng: 105.7894, type: 'DAN_SU', boardingOnly: false },
  { code: 'HANU', name: 'Đại học Hà Nội', campus: 'Nam Từ Liêm', address: 'Km9 Nguyễn Trãi, Nam Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9891, lng: 105.7955, type: 'DAN_SU', boardingOnly: false },
  { code: 'FPT_HN', name: 'Đại học FPT Hà Nội', campus: 'Hòa Lạc', address: 'Khu CNC Hòa Lạc, Thạch Thất, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0125, lng: 105.5253, type: 'DAN_SU', boardingOnly: false },
  { code: 'PKA', name: 'Đại học Phenikaa', campus: 'Yên Nghĩa', address: 'Phường Yên Nghĩa, Hà Đông, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9619, lng: 105.7478, type: 'DAN_SU', boardingOnly: false },
  { code: 'DNU', name: 'Đại học Đại Nam', campus: 'Phú Lãm', address: 'Số 1 Phố Xốm, Phú Lãm, Hà Đông, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9462, lng: 105.7568, type: 'DAN_SU', boardingOnly: false },
  { code: 'TLU_THANG_LONG', name: 'Đại học Thăng Long', campus: 'Đại Kim', address: 'Nghiêm Xuân Yêm, Hoàng Mai, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9759, lng: 105.8155, type: 'DAN_SU', boardingOnly: false },
  { code: 'HOU', name: 'Đại học Mở Hà Nội', campus: 'Bạch Mai', address: 'Nhà B101 Nguyễn Hiền, Hai Bà Trưng, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0022, lng: 105.8473, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUBT', name: 'Đại học Kinh doanh và Công nghệ Hà Nội', campus: 'Vĩnh Tuy', address: 'Số 29A Ngõ 124 Vĩnh Tuy, Hai Bà Trưng, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9998, lng: 105.8758, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNUA', name: 'Học viện Nông nghiệp Việt Nam', campus: 'Trâu Quỳ', address: 'Thị trấn Trâu Quỳ, Gia Lâm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0044, lng: 105.9317, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUC', name: 'Đại học Văn hóa Hà Nội', campus: 'Đê La Thành', address: 'Số 418 La Thành, Đống Đa, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0226, lng: 105.8195, type: 'DAN_SU', boardingOnly: false },
  { code: 'UNETI_HN', name: 'ĐH Kinh tế - Kỹ thuật Công nghiệp', campus: 'Minh Khai', address: 'Số 454 Minh Khai, Hai Bà Trưng, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9962, lng: 105.8691, type: 'DAN_SU', boardingOnly: false },
  { code: 'ULSA', name: 'Đại học Lao động - Xã hội', campus: 'Trần Duy Hưng', address: 'Số 43 Trần Duy Hưng, Cầu Giấy, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0127, lng: 105.8022, type: 'DAN_SU', boardingOnly: false },
  { code: 'VINUNI', name: 'Đại học VinUni', campus: 'Gia Lâm', address: 'Vinhomes Ocean Park, Gia Lâm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9892, lng: 105.9456, type: 'DAN_SU', boardingOnly: false },

  // Các tỉnh phía Bắc (Hải Phòng, Thái Nguyên, Nam Định, Hưng Yên, Vĩnh Phúc, Phú Thọ, Quảng Ninh, Bắc Ninh, Hải Dương...)
  { code: 'VMU', name: 'Đại học Hàng hải Việt Nam', campus: 'Lê Chân', address: 'Số 484 Lạch Tray, Lê Chân, Hải Phòng', province: 'Hải Phòng', region: 'BAC', lat: 20.8364, lng: 106.6951, type: 'DAN_SU', boardingOnly: false },
  { code: 'HPMU', name: 'Đại học Y Dược Hải Phòng', campus: 'Ngô Quyền', address: 'Số 72A Nguyễn Bỉnh Khiêm, Ngô Quyền, Hải Phòng', province: 'Hải Phòng', region: 'BAC', lat: 20.8442, lng: 106.7068, type: 'DAN_SU', boardingOnly: false },
  { code: 'HPU_HP', name: 'Đại học Hải Phòng', campus: 'Kiến An', address: 'Số 171 Phan Đăng Lưu, Kiến An, Hải Phòng', province: 'Hải Phòng', region: 'BAC', lat: 20.8116, lng: 106.6345, type: 'DAN_SU', boardingOnly: false },
  { code: 'TNUT', name: 'ĐH Kỹ thuật Công nghiệp - ĐH Thái Nguyên', campus: 'Tích Lương', address: 'Số 666 Đường 3/2, TP. Thái Nguyên', province: 'Thái Nguyên', region: 'BAC', lat: 21.5446, lng: 105.8473, type: 'DAN_SU', boardingOnly: false },
  { code: 'TNUE', name: 'ĐH Sư phạm - ĐH Thái Nguyên', campus: 'Quang Trung', address: 'Số 20 Lương Ngọc Quyến, TP. Thái Nguyên', province: 'Thái Nguyên', region: 'BAC', lat: 21.5861, lng: 105.8302, type: 'DAN_SU', boardingOnly: false },
  { code: 'TUMP', name: 'ĐH Y Dược - ĐH Thái Nguyên', campus: 'Quang Trung', address: 'Số 284 Lương Ngọc Quyến, TP. Thái Nguyên', province: 'Thái Nguyên', region: 'BAC', lat: 21.5843, lng: 105.8266, type: 'DAN_SU', boardingOnly: false },
  { code: 'ICTU', name: 'ĐH CNTT & Truyền thông - ĐH Thái Nguyên', campus: 'Quyết Thắng', address: 'Đường Z115, Quyết Thắng, TP. Thái Nguyên', province: 'Thái Nguyên', region: 'BAC', lat: 21.5852, lng: 105.8065, type: 'DAN_SU', boardingOnly: false },
  { code: 'NUTE', name: 'Đại học Sư phạm Kỹ thuật Nam Định', campus: 'Lộc Hạ', address: 'Đường Phù Nghĩa, TP. Nam Định', province: 'Nam Định', region: 'BAC', lat: 20.4357, lng: 106.1782, type: 'DAN_SU', boardingOnly: false },
  { code: 'NDUN', name: 'Đại học Điều dưỡng Nam Định', campus: 'Ngô Quyền', address: 'Số 257 Hàn Thuyên, TP. Nam Định', province: 'Nam Định', region: 'BAC', lat: 20.4275, lng: 106.1831, type: 'DAN_SU', boardingOnly: false },
  { code: 'UTEHY', name: 'Đại học Sư phạm Kỹ thuật Hưng Yên', campus: 'Khoái Châu', address: 'Dân Tiến, Khoái Châu, Hưng Yên', province: 'Hưng Yên', region: 'BAC', lat: 20.8485, lng: 105.9921, type: 'DAN_SU', boardingOnly: false },
  { code: 'HPU2', name: 'Đại học Sư phạm Hà Nội 2', campus: 'Xuân Hòa', address: 'Số 32 Nguyễn Văn Linh, Phúc Yên, Vĩnh Phúc', province: 'Vĩnh Phúc', region: 'BAC', lat: 21.2856, lng: 105.7244, type: 'DAN_SU', boardingOnly: false },
  { code: 'HVU', name: 'Đại học Hùng Vương', campus: 'Việt Trì', address: 'Phường Nông Trang, TP. Việt Trì, Phú Thọ', province: 'Phú Thọ', region: 'BAC', lat: 21.3268, lng: 105.3885, type: 'DAN_SU', boardingOnly: false },
  { code: 'HLU_QN', name: 'Đại học Hạ Long', campus: 'Uông Bí', address: 'Số 258 Bạch Đằng, Uông Bí, Quảng Ninh', province: 'Quảng Ninh', region: 'BAC', lat: 21.0344, lng: 106.7538, type: 'DAN_SU', boardingOnly: false },
  { code: 'SDU', name: 'Đại học Sao Đỏ', campus: 'Chí Linh', address: 'Số 76 Nguyễn Thị Duệ, Chí Linh, Hải Dương', province: 'Hải Dương', region: 'BAC', lat: 21.1128, lng: 106.3914, type: 'DAN_SU', boardingOnly: false },
  { code: 'TBUMP', name: 'Đại học Y Dược Thái Bình', campus: 'TP. Thái Bình', address: 'Số 373 Lý Bôn, TP. Thái Bình', province: 'Thái Bình', region: 'BAC', lat: 20.4461, lng: 106.3369, type: 'DAN_SU', boardingOnly: false },
  { code: 'UPES1', name: 'Đại học Thể dục Thể thao Bắc Ninh', campus: 'Từ Sơn', address: 'Trang Hạ, Từ Sơn, Bắc Ninh', province: 'Bắc Ninh', region: 'BAC', lat: 21.1191, lng: 105.9562, type: 'DAN_SU', boardingOnly: false },
  { code: 'UTB', name: 'Đại học Tây Bắc', campus: 'TP. Sơn La', address: 'Phường Quyết Tâm, TP. Sơn La', province: 'Sơn La', region: 'BAC', lat: 21.3012, lng: 103.9381, type: 'DAN_SU', boardingOnly: false },

  // Khối Quân đội & Công an Miền Bắc (Ở nội trú bắt buộc - KHÔNG có trọ thuê ngoài)
  { code: 'MTA', name: 'Học viện Kỹ thuật Quân sự', campus: 'Hoàng Quốc Việt (Hệ Quân sự)', address: 'Số 236 Hoàng Quốc Việt, Bắc Từ Liêm, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0469, lng: 105.7865, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên hệ quân sự Học viện Kỹ thuật Quân sự ở nội trú bắt buộc trong doanh trại nhà trường, không thuê trọ bên ngoài.' },
  { code: 'VMMU', name: 'Học viện Quân y', campus: 'Hà Đông', address: 'Số 160 Phùng Hưng, Hà Đông, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9682, lng: 105.7889, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Học viện Quân y thực hiện chế độ nội trú tập trung trong doanh trại quân đội, không thuê phòng trọ ngoài.' },
  { code: 'MSA', name: 'Học viện Khoa học Quân sự', campus: 'Lai Xá', address: 'Số 322E Lê Trọng Tấn / Lai Xá, Hoài Đức, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0615, lng: 105.7192, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Học viện Khoa học Quân sự ở nội trú bắt buộc trong doanh trại theo điều lệnh quân đội.' },
  { code: 'MLA', name: 'Học viện Hậu cần', campus: 'Long Biên', address: 'Phường Ngọc Thụy, Long Biên, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0625, lng: 105.8812, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Học viện Hậu cần ở nội trú 100% trong doanh trại quân đội, không có nhu cầu thuê trọ ngoài.' },
  { code: 'PKKQ', name: 'Học viện Phòng không - Không quân', campus: 'Sơn Tây', address: 'Xã Kim Sơn, Thị xã Sơn Tây, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0954, lng: 105.4742, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Học viện Phòng không - Không quân sinh hoạt và học tập khép kín trong doanh trại.' },
  { code: 'HVBP', name: 'Học viện Biên phòng', campus: 'Sơn Tây', address: 'Phường Sơn Lộc, Thị xã Sơn Tây, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.1322, lng: 105.4981, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Học viện Biên phòng ở nội trú bắt buộc trong doanh trại nhà trường.' },
  { code: 'SQLQ1', name: 'Trường Sĩ quan Lục quân 1 (ĐH Trần Quốc Tuấn)', campus: 'Sơn Tây', address: 'Xã Cổ Đông, Thị xã Sơn Tây, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.0518, lng: 105.4622, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Trường Sĩ quan Lục quân 1 quản lý học viên nội trú tập trung 100% trong doanh trại.' },
  { code: 'SQCT', name: 'Trường Sĩ quan Chính trị', campus: 'Bắc Ninh / Hòa Lạc', address: 'Phường Vệ An, TP. Bắc Ninh', province: 'Bắc Ninh', region: 'BAC', lat: 21.1892, lng: 106.0685, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Trường Sĩ quan Chính trị ở nội trú tập trung trong doanh trại quân đội.' },
  { code: 'SQPB', name: 'Trường Sĩ quan Pháo binh', campus: 'Sơn Tây', address: 'Xã Thanh Mỹ, Thị xã Sơn Tây, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.1145, lng: 105.4689, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Trường Sĩ quan Pháo binh ở nội trú bắt buộc tại đơn vị.' },
  { code: 'SQDC', name: 'Trường Sĩ quan Đặc công', campus: 'Chương Mỹ', address: 'Thị trấn Xuân Mai, Chương Mỹ, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.8924, lng: 105.5742, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Trường Sĩ quan Đặc công ở nội trú 100% tại doanh trại.' },
  { code: 'C500', name: 'Học viện An ninh Nhân dân', campus: 'Văn Quán', address: 'Số 125 Trần Phú, Văn Quán, Hà Đông, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9788, lng: 105.7862, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên Học viện An ninh Nhân dân ở nội trú bắt buộc theo quy định ngành Công an, không thuê trọ ngoài.' },
  { code: 'T03', name: 'Học viện Chính trị Công an Nhân dân', campus: 'Sóc Sơn', address: 'Xã Tiên Dược, Sóc Sơn, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 21.2541, lng: 105.8475, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên Học viện Chính trị CAND ăn ở tập trung tại ký túc xá nội bộ của Học viện.' },
  { code: 'T06_PCCC', name: 'Đại học Phòng cháy chữa cháy', campus: 'Khuất Duy Tiến', address: 'Số 243 Khuất Duy Tiến, Thanh Xuân, Hà Nội', province: 'Hà Nội', region: 'BAC', lat: 20.9991, lng: 105.7985, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên hệ chính quy ngành Công an tại ĐH Phòng cháy chữa cháy ở nội trú tập trung trong trường.' },
  { code: 'T07_HCKT', name: 'ĐH Kỹ thuật - Hậu cần Công an Nhân dân', campus: 'Thuận Thành', address: 'Thị xã Thuận Thành, Bắc Ninh', province: 'Bắc Ninh', region: 'BAC', lat: 21.0458, lng: 106.0824, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên ĐH Kỹ thuật - Hậu cần CAND ở nội trú bắt buộc trong khuôn viên trường.' },

  // =====================================================================
  // II. MIỀN TRUNG & TÂY NGUYÊN (THANH HÓA -> KHÁNH HÒA & TÂY NGUYÊN)
  // =====================================================================
  { code: 'HDU', name: 'Đại học Hồng Đức', campus: 'TP. Thanh Hóa', address: 'Số 565 Quang Trung, Đông Vệ, TP. Thanh Hóa', province: 'Thanh Hóa', region: 'TRUNG', lat: 19.7765, lng: 105.7812, type: 'DAN_SU', boardingOnly: false },
  { code: 'VINH_UNI', name: 'Đại học Vinh', campus: 'Bến Thủy', address: 'Số 182 Lê Duẩn, TP. Vinh, Nghệ An', province: 'Nghệ An', region: 'TRUNG', lat: 18.6578, lng: 105.6961, type: 'DAN_SU', boardingOnly: false },
  { code: 'VMU_VINH', name: 'Đại học Y khoa Vinh', campus: 'Hưng Dũng', address: 'Số 161 Nguyễn Phong Sắc, TP. Vinh, Nghệ An', province: 'Nghệ An', region: 'TRUNG', lat: 18.6782, lng: 105.6989, type: 'DAN_SU', boardingOnly: false },
  { code: 'VUTED', name: 'Đại học Sư phạm Kỹ thuật Vinh', campus: 'Hưng Dũng', address: 'Số 117 Nguyễn Viết Xuân, TP. Vinh, Nghệ An', province: 'Nghệ An', region: 'TRUNG', lat: 18.6712, lng: 105.7082, type: 'DAN_SU', boardingOnly: false },
  { code: 'HTU', name: 'Đại học Hà Tĩnh', campus: 'Cẩm Vịnh', address: 'Xã Cẩm Vịnh, Cẩm Xuyên, Hà Tĩnh', province: 'Hà Tĩnh', region: 'TRUNG', lat: 18.2945, lng: 105.9241, type: 'DAN_SU', boardingOnly: false },
  { code: 'QBU', name: 'Đại học Quảng Bình', campus: 'Đồng Hới', address: 'Số 312 Lý Thường Kiệt, TP. Đồng Hới, Quảng Bình', province: 'Quảng Bình', region: 'TRUNG', lat: 17.4855, lng: 106.5982, type: 'DAN_SU', boardingOnly: false },

  // Cụm Đại học Huế
  { code: 'HUSC', name: 'ĐH Khoa học - Đại học Huế', campus: 'Vĩnh Ninh', address: 'Số 77 Nguyễn Huệ, TP. Huế', province: 'Thừa Thiên Huế', region: 'TRUNG', lat: 16.4592, lng: 107.5924, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUCE_HUE', name: 'ĐH Kinh tế - Đại học Huế', campus: 'An Cựu', address: 'Số 99 Hồ Đắc Di, TP. Huế', province: 'Thừa Thiên Huế', region: 'TRUNG', lat: 16.4451, lng: 107.5882, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUMP', name: 'ĐH Y Dược - Đại học Huế', campus: 'Vĩnh Ninh', address: 'Số 6 Ngô Quyền, TP. Huế', province: 'Thừa Thiên Huế', region: 'TRUNG', lat: 16.4618, lng: 107.5879, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUED', name: 'ĐH Sư phạm - Đại học Huế', campus: 'Phú Hội', address: 'Số 34 Lê Lợi, TP. Huế', province: 'Thừa Thiên Huế', region: 'TRUNG', lat: 16.4662, lng: 107.5938, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUFL', name: 'ĐH Ngoại ngữ - Đại học Huế', campus: 'An Cựu', address: 'Số 57 Nguyễn Khoa Chiêm, TP. Huế', province: 'Thừa Thiên Huế', region: 'TRUNG', lat: 16.4418, lng: 107.5861, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUL', name: 'ĐH Luật - Đại học Huế', campus: 'An Tây', address: 'Đường Võ Văn Kiệt, TP. Huế', province: 'Thừa Thiên Huế', region: 'TRUNG', lat: 16.4375, lng: 107.5835, type: 'DAN_SU', boardingOnly: false },

  // Cụm Đà Nẵng
  { code: 'DUT', name: 'ĐH Bách khoa - Đại học Đà Nẵng', campus: 'Hòa Khánh', address: 'Số 54 Nguyễn Lương Bằng, Liên Chiểu, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0738, lng: 108.1499, type: 'DAN_SU', boardingOnly: false },
  { code: 'DUE', name: 'ĐH Kinh tế - Đại học Đà Nẵng', campus: 'Mỹ An', address: 'Số 71 Ngũ Hành Sơn, Ngũ Hành Sơn, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0469, lng: 108.2422, type: 'DAN_SU', boardingOnly: false },
  { code: 'UED_DN', name: 'ĐH Sư phạm - Đại học Đà Nẵng', campus: 'Hòa Khánh', address: 'Số 459 Tôn Đức Thắng, Liên Chiểu, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0615, lng: 108.1591, type: 'DAN_SU', boardingOnly: false },
  { code: 'UFLS_DN', name: 'ĐH Ngoại ngữ - Đại học Đà Nẵng', campus: 'Cẩm Lệ', address: 'Số 131 Lương Nhữ Hộc, Cẩm Lệ, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0312, lng: 108.2108, type: 'DAN_SU', boardingOnly: false },
  { code: 'UTE_DN', name: 'ĐH Sư phạm Kỹ thuật - Đại học Đà Nẵng', campus: 'Hải Châu', address: 'Số 48 Cao Thắng, Hải Châu, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0774, lng: 108.2134, type: 'DAN_SU', boardingOnly: false },
  { code: 'VKU', name: 'ĐH CNTT & Truyền thông Việt - Hàn (ĐH Đà Nẵng)', campus: 'Hòa Quý', address: 'Số 470 Trần Đại Nghĩa, Ngũ Hành Sơn, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 15.9752, lng: 108.2531, type: 'DAN_SU', boardingOnly: false },
  { code: 'DTU', name: 'Đại học Duy Tân', campus: 'Hải Châu / Thanh Khê', address: 'Số 254 Nguyễn Văn Linh, Thanh Khê, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0604, lng: 108.2097, type: 'DAN_SU', boardingOnly: false },
  { code: 'DAU', name: 'Đại học Kiến trúc Đà Nẵng', campus: 'Hòa Cường', address: 'Số 566 Núi Thành, Hải Châu, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0341, lng: 108.2215, type: 'DAN_SU', boardingOnly: false },
  { code: 'UDA', name: 'Đại học Đông Á', campus: 'Hòa Cường Bắc', address: 'Số 33 Xô Viết Nghệ Tĩnh, Hải Châu, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 16.0322, lng: 108.2211, type: 'DAN_SU', boardingOnly: false },
  { code: 'FPT_DN', name: 'Đại học FPT Đà Nẵng', campus: 'Hòa Hải', address: 'Khu đô thị FPT City, Ngũ Hành Sơn, Đà Nẵng', province: 'Đà Nẵng', region: 'TRUNG', lat: 15.9688, lng: 108.2608, type: 'DAN_SU', boardingOnly: false },

  // Nam Trung Bộ & Tây Nguyên (bao gồm Pleiku - Gia Lai!)
  { code: 'QNU', name: 'Đại học Quy Nhơn', campus: 'TP. Quy Nhơn', address: 'Số 170 An Dương Vương, TP. Quy Nhơn, Bình Định', province: 'Bình Định', region: 'TRUNG', lat: 13.7589, lng: 109.2185, type: 'DAN_SU', boardingOnly: false },
  { code: 'FPT_QN', name: 'Đại học FPT Quy Nhơn', campus: 'An Phú Thịnh', address: 'Khu đô thị mới An Phú Thịnh, TP. Quy Nhơn, Bình Định', province: 'Bình Định', region: 'TRUNG', lat: 13.8035, lng: 109.2192, type: 'DAN_SU', boardingOnly: false },
  { code: 'MUCE', name: 'Đại học Xây dựng Miền Trung', campus: 'Tuy Hòa', address: 'Số 24 Nguyễn Du, TP. Tuy Hòa, Phú Yên', province: 'Phú Yên', region: 'TRUNG', lat: 13.0954, lng: 109.3168, type: 'DAN_SU', boardingOnly: false },
  { code: 'NTU', name: 'Đại học Nha Trang', campus: 'Vĩnh Thọ', address: 'Số 2 Nguyễn Đình Chiểu, TP. Nha Trang, Khánh Hòa', province: 'Khánh Hòa', region: 'TRUNG', lat: 12.2682, lng: 109.2024, type: 'DAN_SU', boardingOnly: false },
  { code: 'UKH', name: 'Đại học Khánh Hòa', campus: 'TP. Nha Trang', address: 'Số 1 Nguyễn Chánh, TP. Nha Trang, Khánh Hòa', province: 'Khánh Hòa', region: 'TRUNG', lat: 12.2452, lng: 109.1945, type: 'DAN_SU', boardingOnly: false },
  { code: 'NLU_PLEIKU', name: 'Phân hiệu ĐH Nông Lâm TP.HCM tại Gia Lai', campus: 'TP. Pleiku', address: 'Số 126 Lê Thánh Tôn, Diên Hồng / Chí Lăng, TP. Pleiku, Gia Lai', province: 'Gia Lai', region: 'TRUNG', lat: 13.9718, lng: 108.0052, type: 'DAN_SU', boardingOnly: false },
  { code: 'UDA_PLEIKU', name: 'Phân hiệu Đại học Đông Á tại Gia Lai', campus: 'TP. Pleiku', address: 'Đường Phạm Văn Đồng, Phường Thống Nhất, TP. Pleiku, Gia Lai', province: 'Gia Lai', region: 'TRUNG', lat: 13.9924, lng: 108.0091, type: 'DAN_SU', boardingOnly: false },
  { code: 'TNU_BMT', name: 'Đại học Tây Nguyên', campus: 'Buôn Ma Thuột', address: 'Số 567 Lê Duẩn, TP. Buôn Ma Thuột, Đắk Lắk', province: 'Đắk Lắk', region: 'TRUNG', lat: 12.6558, lng: 108.0264, type: 'DAN_SU', boardingOnly: false },
  { code: 'BMU', name: 'Đại học Y Dược Buôn Ma Thuột', campus: 'Tân An', address: 'Số 298 Hà Huy Tập, TP. Buôn Ma Thuột, Đắk Lắk', province: 'Đắk Lắk', region: 'TRUNG', lat: 12.7052, lng: 108.0671, type: 'DAN_SU', boardingOnly: false },
  { code: 'DLU', name: 'Đại học Đà Lạt', campus: 'Phường 8', address: 'Số 1 Phù Đổng Thiên Vương, TP. Đà Lạt, Lâm Đồng', province: 'Lâm Đồng', region: 'TRUNG', lat: 11.9554, lng: 108.4442, type: 'DAN_SU', boardingOnly: false },
  { code: 'YERSIN', name: 'Đại học Yersin Đà Lạt', campus: 'Phường 8', address: 'Số 27 Tôn Thất Tùng, TP. Đà Lạt, Lâm Đồng', province: 'Lâm Đồng', region: 'TRUNG', lat: 11.9612, lng: 108.4418, type: 'DAN_SU', boardingOnly: false },

  // Khối Quân đội Miền Trung (Ở nội trú bắt buộc)
  { code: 'HVHQ', name: 'Học viện Hải quân', campus: 'Nha Trang', address: 'Số 30 Trần Phú, Vĩnh Nguyên, TP. Nha Trang, Khánh Hòa', province: 'Khánh Hòa', region: 'TRUNG', lat: 12.2124, lng: 109.2089, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Học viện Hải quân sinh hoạt và học tập nội trú tập trung 100% trong quân cảng / doanh trại, không thuê trọ ngoài.' },
  { code: 'SQKQ', name: 'Trường Sĩ quan Không quân', campus: 'Nha Trang', address: 'Đường Biệt Thự / Sân bay Nha Trang, TP. Nha Trang, Khánh Hòa', province: 'Khánh Hòa', region: 'TRUNG', lat: 12.2288, lng: 109.1952, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Trường Sĩ quan Không quân ở nội trú bắt buộc tại doanh trại, không thuê phòng trọ bên ngoài.' },
  { code: 'SQTT', name: 'Trường Sĩ quan Thông tin (ĐH Thông tin Liên lạc)', campus: 'Nha Trang (Hệ Quân sự)', address: 'Số 101 Mai Xuân Thưởng, Vĩnh Hòa, TP. Nha Trang, Khánh Hòa', province: 'Khánh Hòa', region: 'TRUNG', lat: 12.2854, lng: 109.1984, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên hệ quân sự Trường Sĩ quan Thông tin ở nội trú tập trung trong doanh trại nhà trường.' },

  // =====================================================================
  // III. MIỀN NAM (TP.HCM, ĐÔNG NAM BỘ & ĐỒNG BẰNG SÔNG CỬU LONG)
  // =====================================================================
  // Cụm ĐHQG TP.HCM & Thủ Đức
  { code: 'HCMUT_CS1', name: 'ĐH Bách khoa - ĐHQG TP.HCM', campus: 'Cơ sở Quận 10', address: 'Số 268 Lý Thường Kiệt, Quận 10, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7721, lng: 106.6579, type: 'DAN_SU', boardingOnly: false },
  { code: 'HCMUT_CS2', name: 'ĐH Bách khoa - ĐHQG TP.HCM', campus: 'Làng Đại học Thủ Đức', address: 'Đông Hòa, Dĩ An / Khu Đô thị ĐHQG Thủ Đức', province: 'TP.HCM', region: 'NAM', lat: 10.8806, lng: 106.8054, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNUHCM_UIT', name: 'ĐH Công nghệ Thông tin - ĐHQG TP.HCM', campus: 'Làng Đại học Thủ Đức', address: 'Khu phố 6, Linh Trung, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8700, lng: 106.8031, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNUHCM_US', name: 'ĐH Khoa học Tự nhiên - ĐHQG TP.HCM', campus: 'Cơ sở Quận 5', address: 'Số 227 Nguyễn Văn Cừ, Quận 5, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7628, lng: 106.6823, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNUHCM_USSH', name: 'ĐH Khoa học Xã hội và Nhân văn - ĐHQG TP.HCM', campus: 'Quận 1 / Thủ Đức', address: 'Số 10-12 Đinh Tiên Hoàng, Quận 1, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7859, lng: 106.7026, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNUHCM_UEL', name: 'ĐH Kinh tế - Luật - ĐHQG TP.HCM', campus: 'Linh Xuân, Thủ Đức', address: 'Số 669 Quốc lộ 1, Linh Xuân, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8709, lng: 106.7782, type: 'DAN_SU', boardingOnly: false },
  { code: 'VNUHCM_IU', name: 'ĐH Quốc tế - ĐHQG TP.HCM', campus: 'Làng Đại học Thủ Đức', address: 'Khu phố 6, Linh Trung, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8776, lng: 106.8016, type: 'DAN_SU', boardingOnly: false },
  { code: 'HCMUTE', name: 'Đại học Sư phạm Kỹ thuật TP.HCM', campus: 'Võ Văn Ngân, Thủ Đức', address: 'Số 1 Võ Văn Ngân, Linh Chiểu, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8507, lng: 106.7719, type: 'DAN_SU', boardingOnly: false },
  { code: 'NLU_HCM', name: 'Đại học Nông Lâm TP.HCM', campus: 'Linh Trung, Thủ Đức', address: 'Khu phố 6, Linh Trung, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8712, lng: 106.7918, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUB_TD', name: 'Đại học Ngân hàng TP.HCM', campus: 'Hoàng Diệu 2, Thủ Đức', address: 'Số 56 Hoàng Diệu 2, Linh Chiểu, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8576, lng: 106.7634, type: 'DAN_SU', boardingOnly: false },
  { code: 'FPT_HCM', name: 'Đại học FPT TP.HCM', campus: 'Khu Công nghệ cao Thủ Đức', address: 'Lô E2a-7 Đường D1, Khu CNC, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8412, lng: 106.8099, type: 'DAN_SU', boardingOnly: false },

  // Các quận trung tâm TP.HCM
  { code: 'UEH', name: 'Đại học Kinh tế TP.HCM', campus: 'Quận 3 / Quận 10', address: 'Số 59C Nguyễn Đình Chiểu, Quận 3, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7831, lng: 106.6948, type: 'DAN_SU', boardingOnly: false },
  { code: 'IUH', name: 'Đại học Công nghiệp TP.HCM', campus: 'Gò Vấp', address: 'Số 12 Nguyễn Văn Bảo, Phường 4, Gò Vấp, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8222, lng: 106.6875, type: 'DAN_SU', boardingOnly: false },
  { code: 'TDTU', name: 'Đại học Tôn Đức Thắng', campus: 'Tân Phong, Quận 7', address: 'Số 19 Nguyễn Hữu Thọ, Tân Phong, Quận 7, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7326, lng: 106.6998, type: 'DAN_SU', boardingOnly: false },
  { code: 'RMIT_SGS', name: 'Đại học RMIT Việt Nam', campus: 'Nam Sài Gòn, Quận 7', address: 'Số 702 Nguyễn Văn Linh, Tân Phong, Quận 7, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7294, lng: 106.6938, type: 'DAN_SU', boardingOnly: false },
  { code: 'UFM', name: 'Đại học Tài chính - Marketing', campus: 'Phú Nhuận / Quận 7', address: 'Số 778 Nguyễn Kiệm, Phú Nhuận, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8124, lng: 106.6788, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUTECH', name: 'Đại học Công nghệ TP.HCM (HUTECH)', campus: 'Điện Biên Phủ, Bình Thạnh', address: 'Số 475A Điện Biên Phủ, Phường 25, Bình Thạnh, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8016, lng: 106.7145, type: 'DAN_SU', boardingOnly: false },
  { code: 'UTH_GTVT', name: 'Đại học Giao thông Vận tải TP.HCM', campus: 'Bình Thạnh', address: 'Số 2 Võ Oanh, Phường 25, Bình Thạnh, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8045, lng: 106.7166, type: 'DAN_SU', boardingOnly: false },
  { code: 'FTU2_HCM', name: 'Đại học Ngoại thương Cơ sở II', campus: 'Bình Thạnh', address: 'Số 15 Đường D5, Phường 25, Bình Thạnh, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8069, lng: 106.7134, type: 'DAN_SU', boardingOnly: false },
  { code: 'VLU', name: 'Đại học Văn Lang', campus: 'Cơ sở 3 - Gò Vấp / Bình Thạnh', address: 'Số 69/68 Đặng Thùy Trâm, Phường 13, Bình Thạnh, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8275, lng: 106.7001, type: 'DAN_SU', boardingOnly: false },
  { code: 'UMP_HCM', name: 'Đại học Y Dược TP.HCM', campus: 'Quận 5', address: 'Số 217 Hồng Bàng, Phường 11, Quận 5, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7554, lng: 106.6648, type: 'DAN_SU', boardingOnly: false },
  { code: 'PNTU', name: 'Đại học Y khoa Phạm Ngọc Thạch', campus: 'Quận 10', address: 'Số 2 Dương Quang Trung, Phường 12, Quận 10, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7736, lng: 106.6644, type: 'DAN_SU', boardingOnly: false },
  { code: 'SGU', name: 'Đại học Sài Gòn', campus: 'Quận 5', address: 'Số 273 An Dương Vương, Phường 3, Quận 5, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7599, lng: 106.6822, type: 'DAN_SU', boardingOnly: false },
  { code: 'HCMUE', name: 'Đại học Sư phạm TP.HCM', campus: 'Quận 5', address: 'Số 280 An Dương Vương, Phường 4, Quận 5, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7612, lng: 106.6821, type: 'DAN_SU', boardingOnly: false },
  { code: 'HCMULAW', name: 'Đại học Luật TP.HCM', campus: 'Quận 4 / Thủ Đức', address: 'Số 2 Nguyễn Tất Thành, Quận 4, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7682, lng: 106.7061, type: 'DAN_SU', boardingOnly: false },
  { code: 'OU_HCM', name: 'Đại học Mở TP.HCM', campus: 'Quận 3 / Nhà Bè', address: 'Số 97 Võ Văn Tần, Quận 3, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7762, lng: 106.6902, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUIT', name: 'Đại học Công Thương TP.HCM', campus: 'Tân Phú', address: 'Số 140 Lê Trọng Tấn, Tây Thạnh, Tân Phú, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8062, lng: 106.6288, type: 'DAN_SU', boardingOnly: false },
  { code: 'UAH', name: 'Đại học Kiến trúc TP.HCM', campus: 'Quận 3', address: 'Số 196 Pasteur, Quận 3, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7824, lng: 106.6952, type: 'DAN_SU', boardingOnly: false },
  { code: 'VAA', name: 'Học viện Hàng không Việt Nam', campus: 'Tân Bình / Phú Nhuận', address: 'Số 104 Nguyễn Văn Trỗi, Phú Nhuận, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7989, lng: 106.6745, type: 'DAN_SU', boardingOnly: false },
  { code: 'NTTU', name: 'Đại học Nguyễn Tất Thành', campus: 'Quận 4 / Quận 12', address: 'Số 300A Nguyễn Tất Thành, Quận 4, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7609, lng: 106.7105, type: 'DAN_SU', boardingOnly: false },
  { code: 'HSU', name: 'Đại học Hoa Sen', campus: 'Quận 1', address: 'Số 8 Nguyễn Văn Tráng, Quận 1, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7704, lng: 106.6924, type: 'DAN_SU', boardingOnly: false },
  { code: 'UEF', name: 'Đại học Kinh tế - Tài chính TP.HCM (UEF)', campus: 'Bình Thạnh', address: 'Số 141-145 Điện Biên Phủ, Bình Thạnh, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7972, lng: 106.7038, type: 'DAN_SU', boardingOnly: false },
  { code: 'HUFLIT', name: 'Đại học Ngoại ngữ - Tin học TP.HCM (HUFLIT)', campus: 'Quận 10 / Hóc Môn', address: 'Số 828 Sư Vạn Hạnh, Quận 10, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7760, lng: 106.6675, type: 'DAN_SU', boardingOnly: false },

  // Đông Nam Bộ & ĐBSCL
  { code: 'TDMU', name: 'Đại học Thủ Dầu Một', campus: 'Phú Hòa', address: 'Số 6 Trần Văn Ơn, Phú Hòa, TP. Thủ Dầu Một, Bình Dương', province: 'Bình Dương', region: 'NAM', lat: 10.9806, lng: 106.6745, type: 'DAN_SU', boardingOnly: false },
  { code: 'VGU', name: 'Đại học Việt Đức', campus: 'Bến Cát', address: 'Vành đai 4, Thới Hòa, Bến Cát, Bình Dương', province: 'Bình Dương', region: 'NAM', lat: 11.1075, lng: 106.6142, type: 'DAN_SU', boardingOnly: false },
  { code: 'EIU', name: 'Đại học Quốc tế Miền Đông', campus: 'TP. Mới Bình Dương', address: 'Đường Nam Kỳ Khởi Nghĩa, TP. Thủ Dầu Một, Bình Dương', province: 'Bình Dương', region: 'NAM', lat: 11.0528, lng: 106.6822, type: 'DAN_SU', boardingOnly: false },
  { code: 'LHU', name: 'Đại học Lạc Hồng', campus: 'Biên Hòa', address: 'Số 10 Huỳnh Văn Nghệ, Bửu Long, TP. Biên Hòa, Đồng Nai', province: 'Đồng Nai', region: 'NAM', lat: 10.9589, lng: 106.7972, type: 'DAN_SU', boardingOnly: false },
  { code: 'DNU_DN', name: 'Đại học Đồng Nai', campus: 'Biên Hòa', address: 'Số 4 Lê Quý Đôn, Tân Hiệp, TP. Biên Hòa, Đồng Nai', province: 'Đồng Nai', region: 'NAM', lat: 10.9522, lng: 106.8588, type: 'DAN_SU', boardingOnly: false },
  { code: 'BVU', name: 'Đại học Bà Rịa - Vũng Tàu', campus: 'TP. Vũng Tàu', address: 'Số 80 Trương Công Định, TP. Vũng Tàu', province: 'Bà Rịa - Vũng Tàu', region: 'NAM', lat: 10.3475, lng: 107.0785, type: 'DAN_SU', boardingOnly: false },
  { code: 'CTU', name: 'Đại học Cần Thơ', campus: 'Khu II Xuân Khánh', address: 'Đường 3/2, Xuân Khánh, Ninh Kiều, Cần Thơ', province: 'Cần Thơ', region: 'NAM', lat: 10.0299, lng: 105.7706, type: 'DAN_SU', boardingOnly: false },
  { code: 'CTUMP', name: 'Đại học Y Dược Cần Thơ', campus: 'An Khánh', address: 'Số 179 Nguyễn Văn Cừ, An Khánh, Ninh Kiều, Cần Thơ', province: 'Cần Thơ', region: 'NAM', lat: 10.0322, lng: 105.7538, type: 'DAN_SU', boardingOnly: false },
  { code: 'NCTU', name: 'Đại học Nam Cần Thơ', campus: 'An Bình', address: 'Số 168 Nguyễn Văn Cừ nối dài, Ninh Kiều, Cần Thơ', province: 'Cần Thơ', region: 'NAM', lat: 10.0082, lng: 105.7232, type: 'DAN_SU', boardingOnly: false },
  { code: 'FPT_CT', name: 'Đại học FPT Cần Thơ', campus: 'An Bình', address: 'Số 600 Nguyễn Văn Cừ nối dài, Ninh Kiều, Cần Thơ', province: 'Cần Thơ', region: 'NAM', lat: 10.0125, lng: 105.7324, type: 'DAN_SU', boardingOnly: false },
  { code: 'AGU', name: 'Đại học An Giang - ĐHQG TP.HCM', campus: 'Long Xuyên', address: 'Số 18 Ung Văn Khiêm, Đông Xuyên, TP. Long Xuyên, An Giang', province: 'An Giang', region: 'NAM', lat: 10.3718, lng: 105.4322, type: 'DAN_SU', boardingOnly: false },
  { code: 'DThU', name: 'Đại học Đồng Tháp', campus: 'Cao Lãnh', address: 'Số 783 Phạm Hữu Lầu, Phường 6, TP. Cao Lãnh, Đồng Tháp', province: 'Đồng Tháp', region: 'NAM', lat: 10.4368, lng: 105.6412, type: 'DAN_SU', boardingOnly: false },
  { code: 'TVU', name: 'Đại học Trà Vinh', campus: 'TP. Trà Vinh', address: 'Số 126 Nguyễn Thiện Thành, Phường 5, TP. Trà Vinh', province: 'Trà Vinh', region: 'NAM', lat: 9.9242, lng: 106.3422, type: 'DAN_SU', boardingOnly: false },
  { code: 'VLUTE', name: 'Đại học Sư phạm Kỹ thuật Vĩnh Long', campus: 'TP. Vĩnh Long', address: 'Số 73 Nguyễn Huệ, Phường 2, TP. Vĩnh Long', province: 'Vĩnh Long', region: 'NAM', lat: 10.2538, lng: 105.9722, type: 'DAN_SU', boardingOnly: false },
  { code: 'TGU', name: 'Đại học Tiền Giang', campus: 'Mỹ Tho', address: 'Ấp Bắc / Thân Cửu Nghĩa, Tiền Giang', province: 'Tiền Giang', region: 'NAM', lat: 10.3622, lng: 106.3512, type: 'DAN_SU', boardingOnly: false },
  { code: 'KGU', name: 'Đại học Kiên Giang', campus: 'Châu Thành', address: 'Số 320A Quốc lộ 61, Minh Lương, Châu Thành, Kiên Giang', province: 'Kiên Giang', region: 'NAM', lat: 9.9145, lng: 105.1452, type: 'DAN_SU', boardingOnly: false },

  // Khối Quân đội & Công an Miền Nam (Ở nội trú bắt buộc - KHÔNG có trọ thuê ngoài)
  { code: 'SQLQ2', name: 'Trường Sĩ quan Lục quân 2 (ĐH Nguyễn Huệ)', campus: 'Tam Phước, Biên Hòa', address: 'Phường Tam Phước, TP. Biên Hòa, Đồng Nai', province: 'Đồng Nai', region: 'NAM', lat: 10.8615, lng: 106.9242, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Trường Sĩ quan Lục quân 2 ở nội trú 100% trong doanh trại quân đội, không thuê phòng trọ bên ngoài.' },
  { code: 'SQCB', name: 'Trường Sĩ quan Công binh (ĐH Ngô Quyền)', campus: 'Thủ Dầu Một', address: 'Số 229B Bạch Đằng, Phú Cường, TP. Thủ Dầu Một, Bình Dương', province: 'Bình Dương', region: 'NAM', lat: 10.9782, lng: 106.6512, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên Trường Sĩ quan Công binh thực hiện chế độ nội trú tập trung trong doanh trại, không thuê trọ ngoài.' },
  { code: 'SQKTQS', name: 'Trường Sĩ quan Kỹ thuật Quân sự (ĐH Trần Đại Nghĩa)', campus: 'Gò Vấp (Hệ Quân sự)', address: 'Số 189 Nguyễn Oanh, Phường 10, Gò Vấp, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8358, lng: 106.6768, type: 'QUAN_DOI', boardingOnly: true, boardingNote: 'Học viên hệ quân sự ĐH Trần Đại Nghĩa ở nội trú bắt buộc tại doanh trại nhà trường.' },
  { code: 'T04_ANND', name: 'Đại học An ninh Nhân dân', campus: 'Linh Trung, Thủ Đức', address: 'Km18 Xa lộ Hà Nội, Linh Trung, TP. Thủ Đức, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.8695, lng: 106.7885, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên Đại học An ninh Nhân dân ở nội trú tập trung 100% trong khuôn viên trường, không thuê trọ bên ngoài.' },
  { code: 'T05_CSND', name: 'Đại học Cảnh sát Nhân dân', campus: 'Tân Phong, Quận 7', address: 'Số 36 Nguyễn Hữu Thọ, Tân Phong, Quận 7, TP.HCM', province: 'TP.HCM', region: 'NAM', lat: 10.7351, lng: 106.7012, type: 'CONG_AN', boardingOnly: true, boardingNote: 'Học viên Đại học Cảnh sát Nhân dân thực hiện chế độ ở nội trú bắt buộc theo quy định ngành Công an.' },
];

const REGION_META = {
  BAC: { code: 'BAC', label: 'Miền Bắc', shortDesc: 'Hà Nội, Hải Phòng, Thái Nguyên, Nam Định, Bắc Ninh, Quảng Ninh...' },
  TRUNG: { code: 'TRUNG', label: 'Miền Trung', shortDesc: 'Đà Nẵng, Huế, Vinh, Quy Nhơn, Nha Trang, Pleiku (Gia Lai), Đà Lạt...' },
  NAM: { code: 'NAM', label: 'Miền Nam', shortDesc: 'TP.HCM, Bình Dương, Đồng Nai, Cần Thơ, Vũng Tàu, An Giang...' },
};

module.exports = {
  VIETNAM_UNIVERSITIES,
  REGION_META,
};
