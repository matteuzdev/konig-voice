import { useCallback, useEffect, useState } from 'react';
import type {
  AuthSessionResponse,
  CreditSummary,
  DashboardSummary,
  ModuleId,
  StudioJob,
  StudioProject,
  StudioUser,
  VoiceProfile,
} from '../shared/types';
import { apiClient, getAuthToken, setAuthToken } from './services/apiClient';
import { StudioLayout } from './components/layout/StudioLayout';
import { ToastStack, type ToastItem } from './components/common/ToastStack';
import { WhatsAppFab } from './components/common/WhatsAppFab';
import { AccessGateModule } from './modules/access-gate/AccessGateModule';
import { DashboardModule } from './modules/dashboard/DashboardModule';
import { VoiceCloneModule } from './modules/voice-clone/VoiceCloneModule';
import { VoiceDesignModule } from './modules/voice-design/VoiceDesignModule';
import { DubbingModule } from './modules/dubbing/DubbingModule';
import { StoriesModule } from './modules/stories/StoriesModule';
import { AudiobookModule } from './modules/audiobook/AudiobookModule';
import { TranscriptionModule } from './modules/transcription/TranscriptionModule';
import { VoiceGalleryModule } from './modules/voice-gallery/VoiceGalleryModule';
import { ProjectsQueueModule } from './modules/projects-queue/ProjectsQueueModule';
import { EnginesLicensesModule } from './modules/engines-licenses/EnginesLicensesModule';
import { AudioToolsModule } from './modules/audio-tools/AudioToolsModule';
import { SuperadminModule } from './modules/superadmin/SuperadminModule';

const DEFAULT_CREDITS: CreditSummary = {
  balance: 0,
  monthlyLimit: 25000,
  usedThisCycle: 0,
  reserved: 0,
};

export default function App() {
  const [user, setUser] = useState<StudioUser | null>(null);
  const [credits, setCredits] = useState<CreditSummary>(DEFAULT_CREDITS);
  const [activeModule, setActiveModule] = useState<ModuleId>('access-gate');
  const [globalSearch, setGlobalSearch] = useState('');

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [jobs, setJobs] = useState<StudioJob[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (
      title: string,
      description?: string,
      tone: 'info' | 'success' | 'warning' | 'error' = 'info'
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [dashRes, voicesRes, projectsRes, jobsRes] = await Promise.all([
        apiClient.getDashboard(),
        apiClient.getVoices(),
        apiClient.getProjects(),
        apiClient.getJobs(),
      ]);
      setDashboard(dashRes);
      setCredits(dashRes.credits);
      setVoices(voicesRes.voices);
      setProjects(projectsRes.projects);
      setJobs(jobsRes.jobs);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Erro ao sincronizar dados com a API do estúdio.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  const handleAuthenticated = useCallback(
    (session: AuthSessionResponse) => {
      setAuthToken(session.token);
      setUser(session.user);
      setCredits(session.credits);
      setActiveModule('dashboard');
    },
    []
  );

  // Restaura a sessão ao recarregar a página (token em sessionStorage,
  // validado no servidor via GET /api/gate/me; expirado volta pro Gate).
  useEffect(() => {
    if (user || !getAuthToken()) return;
    apiClient
      .getMe()
      .then((me) => {
        setUser(me.user);
        setCredits(me.credits);
        setActiveModule('dashboard');
      })
      .catch(() => {
        setAuthToken(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Suporte opcional a ?autostart=1 para pular o Gate em testes automatizados
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !user) {
      apiClient
        .enterDemo(true)
        .then(handleAuthenticated)
        .catch(() => {
          // permanece no Gate se falhar
        });
    }
  }, [handleAuthenticated, user]);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  const handleLogoutToGate = async () => {
    try {
      await apiClient.logout();
    } catch {
      // ignora erro de rede ao sair
    }
    setAuthToken(null);
    setUser(null);
    setDashboard(null);
    setActiveModule('access-gate');
    notify('Sessão encerrada', 'Você retornou ao Gate de acesso do KONIG Voice.', 'info');
  };

  const handleGlobalSearch = (q: string) => {
    setGlobalSearch(q);
    if (q.trim().length >= 2 && activeModule === 'dashboard') {
      setActiveModule('voice-gallery');
    }
  };

  const handleWhatsAppPlaceholder = () => {
    notify(
      'Link de WhatsApp configurável',
      'Defina VITE_WHATSAPP_URL nas variáveis do Cloudflare Pages para ativar o contato comercial oficial da Bravo Labs.',
      'info'
    );
  };

  const showGateFullScreen = !user || activeModule === 'access-gate';

  return (
    <>
      {showGateFullScreen ? (
        <AccessGateModule
          isAuthenticated={Boolean(user)}
          onAuthenticated={handleAuthenticated}
          onReturnToStudio={user ? () => setActiveModule('dashboard') : undefined}
          onNotify={notify}
        />
      ) : (
        <StudioLayout
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          user={user}
          credits={credits}
          globalSearch={globalSearch}
          onGlobalSearchChange={handleGlobalSearch}
          onLogoutToGate={handleLogoutToGate}
        >
          {activeModule === 'dashboard' && (
            <DashboardModule
              summary={dashboard}
              loading={loadingData}
              error={dataError}
              onRefresh={loadWorkspaceData}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'voice-clone' && (
            <VoiceCloneModule onNotify={notify} onDataChanged={loadWorkspaceData} />
          )}

          {activeModule === 'voice-design' && (
            <VoiceDesignModule onNotify={notify} onDataChanged={loadWorkspaceData} />
          )}

          {activeModule === 'dubbing' && (
            <DubbingModule
              voices={voices}
              onNotify={notify}
              onDataChanged={loadWorkspaceData}
            />
          )}

          {activeModule === 'stories' && (
            <StoriesModule
              voices={voices}
              onNotify={notify}
              onDataChanged={loadWorkspaceData}
            />
          )}

          {activeModule === 'audiobook' && (
            <AudiobookModule
              voices={voices}
              onNotify={notify}
              onDataChanged={loadWorkspaceData}
            />
          )}

          {activeModule === 'transcription' && (
            <TranscriptionModule onNotify={notify} onDataChanged={loadWorkspaceData} />
          )}

          {activeModule === 'voice-gallery' && (
            <VoiceGalleryModule
              voices={voices}
              globalSearch={globalSearch}
              loading={loadingData}
              error={dataError}
              onRefresh={loadWorkspaceData}
              onVoicesUpdated={loadWorkspaceData}
              onNavigate={setActiveModule}
              onNotify={notify}
            />
          )}

          {activeModule === 'projects-queue' && (
            <ProjectsQueueModule
              projects={projects}
              jobs={jobs}
              loading={loadingData}
              error={dataError}
              onRefresh={loadWorkspaceData}
              onDataChanged={loadWorkspaceData}
              onNotify={notify}
            />
          )}

          {activeModule === 'engines-licenses' && (
            <EnginesLicensesModule credits={credits} licenseType={user.licenseType} />
          )}

          {activeModule === 'audio-tools' && (
            <AudioToolsModule onNotify={notify} onDataChanged={loadWorkspaceData} />
          )}

          {activeModule === 'superadmin' && user.role === 'superadmin' && (
            <SuperadminModule user={user} onNotify={notify} onDataChanged={loadWorkspaceData} />
          )}
        </StudioLayout>
      )}

      <WhatsAppFab onPlaceholderClick={handleWhatsAppPlaceholder} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
