import { useCallback, useRef, useState, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

// react-native-webview's class typings don't line up with React 19.3's JSX types.
const HiddenWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

/**
 * Extracts text from documents the same way the web app's `extractDocumentText` does,
 * including the `[Page n]` markers the study assistant cites.
 *
 * PDF.js cannot run on the Hermes engine, so PDFs are parsed in a short-lived hidden WebView
 * that loads a pinned PDF.js build. TXT and Markdown are decoded directly.
 */
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

const html = `<!doctype html><html><head><meta charset="utf-8">
<script src="${PDFJS}/pdf.min.js"></script></head><body><script>
pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDFJS}/pdf.worker.min.js';
function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
window.extractPdf = async function(b64, limit){
  try {
    const raw = atob(b64); const data = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    const task = pdfjsLib.getDocument({ data }); const doc = await task.promise; let text = '';
    try {
      for (let page = 1; page <= doc.numPages; page++) {
        const p = await doc.getPage(page); const content = await p.getTextContent();
        text += '\\n[Page ' + page + ']\\n' + content.items.map(function(i){ return 'str' in i ? i.str : ''; }).join(' ') + '\\n';
        if (text.length > limit) throw new Error('This document is too long. Upload a shorter extract.');
      }
    } finally { await task.destroy(); }
    if (text.replace(/\\[Page \\d+\\]/g, '').trim().length < 10) throw new Error('This PDF has no readable text. Upload a text-based PDF or TXT file.');
    send({ ok: true, text });
  } catch (e) { send({ ok: false, error: (e && e.message) || 'The PDF could not be read.' }); }
};
send({ ready: true });
</script></body></html>`;

type Job = { base64: string; limit: number; resolve: (text: string) => void; reject: (error: Error) => void };

export function useDocumentText() {
  const [job, setJob] = useState<Job | null>(null);
  const web = useRef<WebView>(null);

  const extract = useCallback(async (input: { name: string; bytes: Uint8Array; base64: () => Promise<string> }, limit = Infinity) => {
    if (!/\.pdf$/i.test(input.name)) {
      const text = new TextDecoder().decode(input.bytes);
      if (!text.trim()) throw new Error('Document has no readable text.');
      if (text.length > limit) throw new Error('This document is too long. Upload a shorter extract.');
      return text;
    }
    const base64 = await input.base64();
    return new Promise<string>((resolve, reject) => setJob({ base64, limit: Number.isFinite(limit) ? limit : 1e12, resolve, reject }));
  }, []);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      if (!job) return;
      const message = JSON.parse(event.nativeEvent.data) as { ready?: boolean; ok?: boolean; text?: string; error?: string };
      if (message.ready) {
        web.current?.injectJavaScript(`window.extractPdf(${JSON.stringify(job.base64)}, ${job.limit}); true;`);
        return;
      }
      if (message.ok) job.resolve(message.text ?? '');
      else job.reject(new Error(message.error || 'The PDF could not be read.'));
      setJob(null);
    },
    [job],
  );

  const element = job ? (
    <View style={{ width: 0, height: 0, overflow: 'hidden' }} pointerEvents="none">
      <HiddenWebView
        ref={web}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost/' }}
        onMessage={onMessage}
        onError={() => {
          job.reject(new Error('The PDF reader could not load. Check your connection and try again.'));
          setJob(null);
        }}
        javaScriptEnabled
      />
    </View>
  ) : null;

  return { extract, element, busy: !!job };
}
