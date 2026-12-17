import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Cpu,
  FileText,
  FolderKanban,
  KeyRound,
  Languages,
  LayoutGrid,
  Library,
  LogOut,
  Menu,
  Mic,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import type { CreditSummary, ModuleId, StudioUser } from '../../../shared/types';
import { BrandWordmark } from '../common/BrandWordmark';

export interface NavModuleItem {
  id: ModuleId;
  label: string;
  shortDesc: string;
  group: 'producao' | 'biblioteca' | 'operacao';
  icon: React.ComponentType<{ className?: string }>;
}

export const STUDIO_MODULES: NavModuleItem[] = [
  { id: 'dashboard', label: 'Início', shortDesc: 'Visão geral e fila', group: 'producao', icon: LayoutGrid },
  { id: 'voice-clone', label: 'Clone de voz', shortDesc: 'Amostra e consentimento', group: 'producao', icon: Mic },
  { id: 'voice-design', label: 'Design de voz', shortDesc: 'Prompt e variações A/B/C', group: 'producao', icon: SlidersHorizontal },
  { id: 'dubbing', label: 'Dublagem', shortDesc: 'Timeline e sincronia', group: 'producao', icon: Languages },
  { id: 'stories', label: 'Histórias', shortDesc: 'Roteiro multi-personagem', group: 'producao', icon: Sparkles },
  { id: 'audiobook', label: 'Audiobook', shortDesc: 'Capítulos e pronúncia', group: 'producao', icon: BookOpen },
  { id: 'transcription', label: 'Transcrição', shortDesc: 'Diarização e SRT/VTT', group: 'producao', icon: FileText },
  { id: 'voice-gallery', label: 'Galeria de vozes', shortDesc: 'Catálogo e licenças', group: 'biblioteca', icon: Library },
  { id: 'projects-queue', label: 'Projetos e fila', shortDesc: 'Jobs, status e prioridade', group: 'operacao', icon: FolderKanban },
  { id: 'engines-licenses', label: 'Motores e licenças', shortDesc: 'Chatterbox MIT e créditos', group: 'operacao', icon: Cpu },
  { id: 'audio-tools', label: 'Ferramentas', shortDesc: 'Loudness, ruído e DSP', group: 'operacao', icon: Wrench },
  { id: 'access-gate', label: 'Gate de acesso', shortDesc: 'Login, convite e uso', group: 'operacao', icon: KeyRound },
  // Visível só para o superadmin (dono); o back também barra (403) quem não é.
  { id: 'superadmin', label: 'Superadmin', shortDesc: 'Convites, papéis, auditoria e saúde', group: 'operacao', icon: ShieldCheck },
];

interface StudioLayoutProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  user: StudioUser;
  credits: CreditSummary;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  onLogoutToGate: () => void;
  children: React.ReactNode;
}

export const StudioLayout: React.FC<StudioLayoutProps> = ({
  activeModule,
  onSelectModule,
  user,
  credits,
  globalSearch,
  onGlobalSearchChange,
  onLogoutToGate,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setProfileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const currentModuleInfo =
    STUDIO_MODULES.find((m) => m.id === activeModule) || STUDIO_MODULES[0];

  const handleNavClick = (id: ModuleId) => {
    onSelectModule(id);
    setMobileMenuOpen(false);
  };

  const renderNavGroups = () => {
    const groups: Array<{ key: NavModuleItem['group']; label: string }> = [
      { key: 'producao', label: 'Estúdio' },
      { key: 'biblioteca', label: 'Catálogo' },
      { key: 'operacao', label: 'Operação e acesso' },
    ];

    return (
      <nav aria-label="Navegação principal do estúdio" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {groups.map((grp) => (
          <div key={grp.key}>
            <p className="px-3 mb-2 text-xs font-medium text-[#6E7C91]">{grp.label}</p>
            <ul className="space-y-1">
              {STUDIO_MODULES.filter(
                (m) => m.group === grp.key && (m.id !== 'superadmin' || user.role === 'superadmin')
              ).map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[40px] px-3 py-2 rounded-md flex items-center gap-3 text-sm font-medium transition-colors text-left cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#151D27] text-[#16E2A8]'
                          : 'text-[#B8C2D1] hover:text-[#EDF1F7] hover:bg-[#11161E]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#16E2A8]' : 'text-[#6E7C91]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    );
  };

  const roleLabel =
    user.role === 'superadmin'
      ? 'Superadministrador'
      : user.role === 'admin'
      ? 'Administrador'
      : user.role === 'operador'
      ? 'Operador'
      : 'Cliente';

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#EDF1F7] flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] lg:shrink-0 border-r border-[#202937] bg-[#0C0F14] sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-[#202937] flex items-center">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            aria-label="Ir para o início do KONIG Voice"
            className="text-left cursor-pointer"
          >
            <BrandWordmark size="md" showSignature />
          </button>
        </div>

        {renderNavGroups()}

        <div className="p-4 border-t border-[#202937] text-xs text-[#6E7C91] space-y-1">
          <p className="font-medium text-[#B8C2D1] truncate">{user.workspaceName}</p>
          <p>
            Licença {user.licenseType} · {user.isDemoSession ? 'Sessão demo' : 'Sessão ativa'}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação do estúdio"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] bg-[#0C0F14] border-r border-[#202937] h-full flex flex-col">
            <div className="h-16 px-5 border-b border-[#202937] flex items-center justify-between">
              <BrandWordmark size="md" showSignature />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu de navegação"
                className="h-11 w-11 rounded-md border border-[#202937] text-[#B8C2D1] hover:text-[#EDF1F7] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavGroups()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 border-b border-[#202937] bg-[#090B0E]/95 backdrop-blur-sm px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden h-11 w-11 rounded-md border border-[#202937] bg-[#10141A] text-[#EDF1F7] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden shrink-0">
              <BrandWordmark size="sm" showSignature={false} />
            </div>
            <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#6E7C91] whitespace-nowrap">Estúdio</span>
              <span className="text-[#3A475C]" aria-hidden="true">/</span>
              <span className="font-medium text-[#EDF1F7] truncate">
                {currentModuleInfo.label}
              </span>
            </div>
          </div>

          {/* Search */}
          <div className="hidden md:flex items-center flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-[#6E7C91] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              placeholder="Buscar vozes, projetos ou módulos..."
              aria-label="Buscar vozes, projetos ou módulos"
              className="w-full h-10 pl-9 pr-3 rounded-md border border-[#202937] bg-[#10141A] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91] focus:border-[#16E2A8]"
            />
          </div>

          {/* Credits + Profile */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSelectModule('engines-licenses')}
              aria-label={`Saldo de créditos: ${credits.balance.toLocaleString('pt-BR')} disponíveis`}
              className="hidden sm:flex items-center gap-2 h-10 px-3 rounded-md border border-[#202937] bg-[#10141A] hover:border-[#324055] transition-colors cursor-pointer whitespace-nowrap"
            >
              <AudioLines className="w-4 h-4 text-[#16E2A8] shrink-0" />
              <span className="font-mono text-xs tabular-nums text-[#EDF1F7]">
                {credits.balance.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs text-[#8C99AD]">créditos</span>
            </button>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Menu do perfil e sessão"
                className="h-10 px-3 rounded-md border border-[#202937] bg-[#10141A] hover:border-[#324055] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <UserRound className="w-4 h-4 text-[#8C99AD]" />
                <span className="hidden sm:inline text-sm font-medium text-[#EDF1F7] max-w-[140px] xl:max-w-[185px] truncate">
                  {user.name}
                </span>
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-lg border border-[#202937] bg-[#10141A] shadow-2xl shadow-black/60 p-3 space-y-3 z-50"
                >
                  <div className="pb-2.5 border-b border-[#202937]">
                    <p className="text-sm font-semibold text-[#EDF1F7] truncate">{user.name}</p>
                    <p className="text-xs text-[#8C99AD] truncate mt-0.5">{user.email}</p>
                    <p className="text-xs text-[#16E2A8] mt-1.5">
                      {roleLabel} · Licença {user.licenseType}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onSelectModule('engines-licenses');
                      }}
                      className="w-full px-3 py-2 text-left text-sm text-[#B8C2D1] hover:text-[#EDF1F7] hover:bg-[#151D27] rounded-md cursor-pointer"
                    >
                      Créditos e licenças
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onSelectModule('access-gate');
                      }}
                      className="w-full px-3 py-2 text-left text-sm text-[#B8C2D1] hover:text-[#EDF1F7] hover:bg-[#151D27] rounded-md cursor-pointer"
                    >
                      Abrir Gate de acesso
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogoutToGate();
                      }}
                      className="w-full px-3 py-2 text-left text-sm text-[#E55353] hover:bg-[#1E1317] rounded-md flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Encerrar sessão
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-[#202937] pl-4 sm:pl-6 lg:pl-8 pr-20 py-4 text-xs text-[#6E7C91] flex flex-wrap items-center justify-between gap-2">
          <span>KONIG Voice · Bravo Labs</span>
          <span>
            Plataforma Cloudflare Pages/Workers · Motor Chatterbox (MIT) sob licença
          </span>
        </footer>
      </div>
    </div>
  );
};
