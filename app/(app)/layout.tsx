import AppShell from '@/components/AppShell';
import RealtimeRefresher from '@/components/RealtimeRefresher';
import LogoFirstRun from '@/components/LogoFirstRun';
import WhatsNewTour from '@/components/WhatsNewTour';
import { getLogoVersion, logoPublicUrl } from '@/lib/logo';
import { listNoteStamps } from '@/lib/notes';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [version, noteStamps] = await Promise.all([getLogoVersion(), listNoteStamps()]);

  return (
    <>
      <AppShell logoUrl={logoPublicUrl(192, version)} noteStamps={noteStamps}>
        {children}
      </AppShell>
      <RealtimeRefresher />
      {/* Primera vez: preguntamos por el logo. */}
      {!version && <LogoFirstRun />}
      {/* Novedades de la versión: después del logo, si toca preguntarlo. */}
      <WhatsNewTour waitForLogoPrompt={!version} />
    </>
  );
}
