import { useEffect, useState } from 'react';

/**
 * 僅列印時顯示：站名 + 列印時間。
 * 螢幕上 display:none。時間只在瀏覽器掛載後才寫入，
 * 避免建置當下的時間被預渲染進每個靜態頁（爬蟲／AI 會把它當正文）。
 */
export default function PrintHeader() {
  const [printedAt, setPrintedAt] = useState('');
  useEffect(() => {
    setPrintedAt(new Date().toLocaleString('zh-Hant'));
  }, []);
  return (
    <div className="hidden print:block text-xs text-black border-b border-gray-400 pb-2 mb-4">
      <div className="font-semibold">留德華 · Study in Germany</div>
      {printedAt && <div className="text-gray-600">列印於 {printedAt}</div>}
    </div>
  );
}
