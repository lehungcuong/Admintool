# React + Vite

## AI local cho chatbot Phúc Ngôn

API tra cứu FAQ dùng các câu trả lời đã công bố. Khi tra cứu chưa tìm thấy kết quả, Ollama có thể chọn một câu trả lời trong danh sách phù hợp. Nếu mô hình không chọn được hoặc quá thời gian chờ, chatbot gửi đường dẫn Zalo như bình thường.

Để chạy cùng backend local, chạy `ollama pull qwen2.5:3b` và `ollama serve` nếu Ollama chưa chạy. Đặt các biến sau cho tiến trình backend:

```dotenv
FAQ_AI_URL=http://127.0.0.1:11434/api/chat
FAQ_AI_MODEL=qwen2.5:3b
```

Trên Vercel, đặt `FAQ_AI_URL` thành endpoint HTTPS tương thích `/api/chat` của máy chủ mô hình và cấu hình `FAQ_AI_TOKEN` cho cả backend lẫn cổng xác thực. Giữ Ollama trên loopback và chỉ chuyển tiếp yêu cầu đã xác thực qua cổng đó. Để trống URL nếu chưa có máy chủ kết nối với Vercel. Không đưa token vào mã nguồn hoặc biến `VITE_*`.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
