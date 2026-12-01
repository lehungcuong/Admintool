const cambridge = 'https://www.cambridgeenglish.org/exams-and-tests/qualifications';
const cambridgeFiles = 'https://www.cambridgeenglish.org/Images';
const youngLearnerImage = `${cambridgeFiles}/young-learners-certificates.jpg`;

export const programs = [
  {
    slug: 'pre-starter', name: 'Pre-starter', color: '#9a3c66',
    summary: 'Làm quen với tiếng Anh qua âm thanh, từ vựng và những tình huống gần gũi.',
    introduction: 'Pre-starter là chương trình làm quen của Phúc Ngôn. Bé bắt đầu bằng việc nghe, nhận diện và nhắc lại những từ, cụm từ thường gặp để tự tin hơn khi sử dụng tiếng Anh.',
    audience: 'Bé mới bắt đầu học tiếng Anh hoặc cần làm quen với việc nghe và nói trước khi học Starters.',
    skills: ['Nhận biết từ vựng qua hình ảnh và âm thanh.', 'Nghe và làm theo chỉ dẫn ngắn, quen thuộc.', 'Chào hỏi, giới thiệu tên và dùng các cụm từ đơn giản.'],
  },
  {
    slug: 'starters', name: 'Starters', color: '#215d9b',
    exam: {
      name: 'Pre A1 Starters', level: 'Pre A1', url: `${cambridge}/young-learners/paper/starters/`, youngLearners: true,
      certificate: {
        url: `${cambridgeFiles}/603463-cer_6668_v1_oct20_young_learners_sor_update_article_final.pdf#page=2`,
        preview: 'young-learners',
        caption: 'Mẫu Starters Digital ở bên trái. Liên kết bên dưới mở mẫu Starters tại Hình 1, trang 2 trong tài liệu Cambridge.',
      },
    },
    summary: 'Bắt đầu dùng tiếng Anh để nói về bản thân và thế giới xung quanh.',
    introduction: 'Starters hướng đến Cambridge English Pre A1 Starters, kỳ thi đầu tiên trong nhóm dành cho trẻ em. Bé làm quen với các nhiệm vụ nghe, nói, đọc và viết về những chủ đề gần gũi.',
    audience: 'Bé đã biết một số từ và cụm từ quen thuộc, sẵn sàng luyện nghe và trả lời những câu hỏi ngắn.',
    skills: ['Nghe từ và chỉ dẫn đơn giản, nhận biết thông tin qua tranh.', 'Đọc, nhận diện và viết từ vựng về chủ đề quen thuộc.', 'Trả lời câu hỏi ngắn về bản thân hoặc hình ảnh.'],
  },
  {
    slug: 'movers', name: 'Movers', color: '#20745b',
    exam: {
      name: 'A1 Movers', level: 'A1', url: `${cambridge}/young-learners/paper/movers/`, youngLearners: true,
      certificate: {
        url: `${cambridgeFiles}/181158-cambridge-english-placement-test-for-young-learners-teachers-guide.pdf#page=3`,
        caption: 'Mẫu Movers nằm giữa ba chứng chỉ ở cuối trang 3, mục “The certificates”.',
        preview: 'movers',
      },
    },
    summary: 'Giao tiếp về sinh hoạt hằng ngày và bắt đầu dùng tiếng Anh thành câu.',
    introduction: 'Movers hướng đến Cambridge English A1 Movers, cấp tiếp theo sau Starters. Bé mở rộng vốn từ và luyện dùng câu đơn giản để trao đổi về gia đình, trường học và hoạt động thường ngày.',
    audience: 'Bé đã có nền tảng Starters hoặc có thể nghe hiểu và trả lời các câu hỏi ngắn bằng tiếng Anh.',
    skills: ['Nghe và tìm thông tin trong đoạn hội thoại ngắn.', 'Đọc đoạn văn ngắn và viết câu đơn giản theo gợi ý.', 'Miêu tả tranh, kể sự việc đơn giản và trả lời câu hỏi về đời sống hằng ngày.'],
  },
  {
    slug: 'flyers', name: 'Flyers', color: '#875708',
    exam: {
      name: 'A2 Flyers', level: 'A2', url: `${cambridge}/young-learners/paper/flyers/`, youngLearners: true,
      certificate: {
        url: youngLearnerImage,
        preview: 'young-learners', caption: 'Mẫu Flyers ở bên phải trong ảnh do Cambridge English công bố.',
      },
    },
    summary: 'Nối các câu để mô tả, kể chuyện và trao đổi thông tin quen thuộc.',
    introduction: 'Flyers hướng đến Cambridge English A2 Flyers, cấp cuối trong nhóm bài thi dành cho trẻ em. Bé luyện xử lý đoạn nghe và đọc dài hơn, đồng thời diễn đạt ý bằng các câu có liên kết.',
    audience: 'Bé đã có nền tảng Movers hoặc có thể dùng câu tiếng Anh đơn giản để kể và trao đổi thông tin.',
    skills: ['Nghe và xác định ý chính, chi tiết trong các tình huống quen thuộc.', 'Đọc đoạn văn và viết một đoạn ngắn dựa trên tranh hoặc gợi ý.', 'Hỏi đáp, mô tả và kể chuyện bằng các câu liên tiếp.'],
  },
  {
    slug: 'ket', name: 'KET', color: '#6848a0',
    exam: {
      name: 'A2 Key', level: 'A2', url: `${cambridge}/key/`,
      certificate: {
        url: `${cambridgeFiles}/610842-a2-key-handbook-for-teachers.pdf#page=5`,
        caption: 'Mẫu Key English Test ở cột bên phải, trang 5 của PDF A2 Key Handbook for teachers.',
        preview: 'key',
      },
    },
    summary: 'Củng cố tiếng Anh A2 và làm quen với dạng bài Cambridge A2 Key.',
    introduction: 'KET là tên quen thuộc của Cambridge English A2 Key. Chương trình giúp học viên củng cố bốn kỹ năng ở mức A2 và luyện giao tiếp trong những tình huống cơ bản. A2 Key for Schools cùng cấp độ, với nội dung phù hợp hơn với lứa tuổi học sinh.',
    audience: 'Học viên có nền tảng tiếng Anh cơ bản và muốn chuẩn bị cho bài thi Cambridge cấp A2.',
    skills: ['Đọc và hiểu thông báo, tin nhắn và văn bản ngắn.', 'Viết thông điệp ngắn phù hợp với tình huống.', 'Nghe thông tin chính và trao đổi trực tiếp về các chủ đề quen thuộc.'],
  },
  {
    slug: 'pet', name: 'PET', color: '#a33b28',
    exam: {
      name: 'B1 Preliminary', level: 'B1', url: `${cambridge}/preliminary/`,
      certificate: {
        url: `${cambridgeFiles}/168150-b1-preliminary-teachers-handbook.pdf#page=5`,
        caption: 'Mẫu Preliminary English Test ở cột bên phải, trang 5 của PDF B1 Preliminary Handbook for teachers.',
        preview: 'pet',
      },
    },
    summary: 'Phát triển tiếng Anh B1 và làm quen với bài thi Cambridge B1 Preliminary.',
    introduction: 'PET là tên quen thuộc của Cambridge English B1 Preliminary. Học viên tập diễn đạt rõ ràng hơn khi nói, viết và trao đổi ý kiến trong các chủ đề đời sống. B1 Preliminary for Schools cùng cấp độ, với chủ đề gần gũi hơn với học sinh.',
    audience: 'Học viên có nền tảng A2 và muốn tiến tới mức B1 hoặc chuẩn bị cho bài thi Cambridge B1 Preliminary.',
    skills: ['Đọc văn bản đời thường và tìm ý chính, chi tiết và quan điểm.', 'Viết email hoặc đoạn văn có ý rõ ràng và liên kết.', 'Nghe để hiểu ý chính và thảo luận, giải thích lựa chọn hoặc ý kiến.'],
  },
];
