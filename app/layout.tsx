import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '나혼자산다 — 3D 자취방 꾸미기 & 이사 시뮬레이션',
  description:
    '나혼자산다에서 가구를 배치하고 TV와 소파를 즐기며, 일상의 귀찮은 일을 해결해 돈을 벌고 더 좋은 가구와 더 큰 집으로 이사하는 3D 라이프 시뮬레이션 게임.',
  openGraph: {
    title: '나혼자산다 — 3D 자취방 꾸미기 & 이사 시뮬레이션',
    description:
      '가구를 배치하고 일상의 귀찮은 일을 해결해 돈을 벌어 더 좋은 집으로 이사하세요.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '나혼자산다 — 3D 자취방 꾸미기 & 이사 시뮬레이션',
    description:
      '가구를 배치하고 일상의 귀찮은 일을 해결해 돈을 벌어 더 좋은 집으로 이사하세요.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body data-state="title" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
