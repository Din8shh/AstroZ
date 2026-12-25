// Methodology, privacy and disclaimer pages (SPEC §7 screen 12, §12 launch checklist), opened from Settings.
import { AnswerBar, AnswerSky, Paper } from '../components/Answer';
import o3 from '../components/Outlook.module.css';
import { useT, type MessageKey } from '../i18n';
import { hrefFor } from '../router';
import s from './More.module.css';

const PAGES: Record<'method' | 'privacy' | 'disclaimer', { bar: MessageKey; title: MessageKey; paras: MessageKey[] }> = {
  method: { bar: 'settings.methodTitle', title: 'method.title', paras: ['method.engine', 'method.day', 'method.periods', 'method.match', 'method.muhurtham', 'method.outlook', 'method.limits'] },
  privacy: { bar: 'settings.privacy', title: 'privacy.title', paras: ['privacy.p1', 'privacy.p2', 'privacy.p3', 'privacy.p4'] },
  disclaimer: { bar: 'settings.note', title: 'disclaimer.title', paras: ['disclaimer.body'] },
};

export function InfoScreen({ page }: { page: keyof typeof PAGES }) {
  const t = useT();
  const p = PAGES[page];
  return (
    <main className={o3.screen} id="main" data-testid={`info-${page}`}>
      <AnswerSky tone="more">
        <AnswerBar title={t(p.bar)} backHref={hrefFor('more')} testId="info-title" />
        <h1 className={s.pageTitle}>{t(p.title)}</h1>
      </AnswerSky>
      <Paper>
        <div className={s.paras}>{p.paras.map((k) => <p key={k}>{t(k)}</p>)}</div>
      </Paper>
    </main>
  );
}
