import type { Metadata } from 'next';
export const viewport = { themeColor: '#ffd183' };
export const metadata: Metadata = {
  title: 'Siêu thị xanh | Cửa hàng thực phẩm tươi',
  description: 'Mua thịt tươi, thịt hộp, hải sản, rau củ và trái cây tại Siêu thị xanh. Xem quy cách, giá bán và đặt hàng trực tuyến.',
  icons: { icon: '/mark.svg' },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
