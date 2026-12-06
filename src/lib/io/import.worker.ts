import { userMessage } from "@/lib/user-error";
import { COPY, setLocale, type Locale } from "@/config/copy";
import { readImport } from './import';
self.onmessage = async (event: MessageEvent<{ name: string; data: ArrayBuffer; locale: Locale }>) => {
  setLocale(event.data.locale);
  try { self.postMessage({ sheets: await readImport(event.data.name, event.data.data) }); }
  catch (error) { self.postMessage({ error: userMessage(error, COPY.import.parseFailed) }); }
};
