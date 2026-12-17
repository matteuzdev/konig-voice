import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import type { AuthSessionResponse } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';
import { BrandWordmark } from '../../components/common/BrandWordmark';

interface AccessGateModuleProps {
  isAuthenticated: boolean;
  onAuthenticated: (session: AuthSessionResponse) => void;
  onReturnToStudio?: () => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type GateTab = 'invite' | 'login' | 'consult';

export const AccessGateModule: React.FC<AccessGateModuleProps> = ({
  isAuthenticated,
  onAuthenticated,
  onReturnToStudio,
  onNotify,
}) => {
  // Login humano primeiro: quem já tem conta cai direto em Entrar
  // (e-mail + senha). Convite é a 2ª aba, consulta a 3ª.
  const [tab, setTab] = useState<GateTab>('login');
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [bootstrapMode, setBootstrapMode] = useState<'locked' | 'passcode' | 'done'>('done');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [responsibleAccepted, setResponsibleAccepted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Invite form (convite cria conta: nome, e-mail e senha própria)
  const [inviteCode, setInviteCode] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [invitePasswordConfirm, setInvitePasswordConfirm] = useState('');

  // Login / Admin bootstrap form
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasswordConfirm, setLoginPasswordConfirm] = useState('');
  const [adminCode, setAdminCode] = useState('');

  // Access on request form (no invented prices)
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqOrg, setReqOrg] = useState('');
  const [reqUseCase, setReqUseCase] = useState('');
  const [reqSubmitted, setReqSubmitted] = useState(false);

  const loadGateStatus = () => {
    setStatusError(null);
    apiClient
      .getGateStatus()
      .then((s) => {
        setBootstrapRequired(s.bootstrapRequired);
        setBootstrapMode(s.bootstrapMode);
      })
      .catch(() => {
        // Erro visível, nunca fingir que já existe conta.
        setStatusError(
          'Não foi possível verificar o estado do acesso agora. Confira a conexão e tente de novo.'
        );
      });
  };

  useEffect(loadGateStatus, []);

  const handleQuickDemo = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const session = await apiClient.enterDemo(true);
      onAuthenticated(session);
      onNotify(
        'Modo demonstração iniciado',
        'Sessão demonstrativa conectada à API de preview com contratos Cloudflare.',
        'success'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao abrir demonstração.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!responsibleAccepted) {
      setFormError('É obrigatório confirmar o aceite de uso responsável da voz antes de continuar.');
      return;
    }
    if (invitePassword.length < 8) {
      setFormError('Crie uma senha com pelo menos 8 caracteres — é com ela que você entra depois.');
      return;
    }
    if (invitePassword !== invitePasswordConfirm) {
      setFormError('As senhas não conferem. Digite a mesma senha nos dois campos.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await apiClient.redeemInvite({
        code: inviteCode,
        name: inviteName,
        email: inviteEmail,
        password: invitePassword,
        responsibleUseAccepted: responsibleAccepted,
      });
      onAuthenticated(session);
      onNotify('Convite validado no Gate', `Licença ${session.user.licenseType} ativada.`, 'success');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Código de convite inválido.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    // Aceite cobrado na criação da conta; entrar de novo não trava no checkbox.
    if (bootstrapRequired && !responsibleAccepted) {
      setFormError('Confirme o aceite de uso responsável da voz para criar a conta do superadmin (dono).');
      return;
    }
    if (bootstrapRequired && loginPassword !== loginPasswordConfirm) {
      setFormError('As senhas não conferem. Digite a mesma senha nos dois campos.');
      return;
    }
    setSubmitting(true);
    try {
      const session = bootstrapRequired
        ? await apiClient.bootstrapAdmin({
            name: loginName,
            email: loginEmail,
            password: loginPassword,
            adminCode,
            responsibleUseAccepted: responsibleAccepted,
          })
        : await apiClient.login({
            email: loginEmail,
            password: loginPassword,
            responsibleUseAccepted: true,
          });
      setBootstrapRequired(false);
      onAuthenticated(session);
      onNotify('Acesso autenticado', `Bem-vindo, ${session.user.name}.`, 'success');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!responsibleAccepted) {
      setFormError('Aceite os termos de uso responsável da voz para enviar a solicitação.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.submitAccessRequest({
        name: reqName,
        email: reqEmail,
        organization: reqOrg,
        useCase: reqUseCase,
        responsibleUseAccepted: responsibleAccepted,
      });
      setReqSubmitted(true);
      onNotify('Solicitação registrada', res.message, 'success');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível enviar a solicitação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#EDF1F7] flex flex-col justify-between">
      {/* Minimal Header */}
      <header className="h-16 px-5 sm:px-8 border-b border-[#202937] flex items-center justify-between gap-4">
        <BrandWordmark size="md" showSignature />
        {isAuthenticated && onReturnToStudio ? (
          <button
            type="button"
            onClick={onReturnToStudio}
            className="h-9 px-3.5 rounded-md border border-[#253142] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao estúdio
          </button>
        ) : (
          <span className="text-xs text-[#8C99AD] whitespace-nowrap">
            Entre com sua conta ou ative um convite
          </span>
        )}
      </header>

      {/* Main Split */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Editorial Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#16E2A8]">
              Estúdio de Voz Profissional · Bravo Labs
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.12] text-[#EDF1F7]">
              Produção vocal sob licença, controle técnico e consentimento rastreável.
            </h1>
            <p className="text-sm sm:text-base text-[#8C99AD] leading-relaxed max-w-xl">
              Clone supervisionado, design paramétrico, dublagem por locutor, roteiros multi-personagem, audiobooks, transcrição diarizada e cadeia DSP rodando sobre Cloudflare Pages, D1, R2, Queues e adaptador Chatterbox (MIT).
            </p>
          </div>

          {/* Subtle Studio Waveform Graphic */}
          <div
            aria-hidden="true"
            className="h-16 rounded-lg border border-[#202937] bg-[#10141A] px-4 flex items-center gap-[4px]"
          >
            {[0.18, 0.34, 0.56, 0.42, 0.78, 0.65, 0.38, 0.86, 0.94, 0.61, 0.44, 0.72, 0.53, 0.31, 0.68, 0.82, 0.49, 0.36, 0.62, 0.74, 0.45, 0.28, 0.55, 0.39, 0.22].map(
              (v, i) => (
                <span
                  key={i}
                  style={{ height: `${Math.round(v * 70)}%` }}
                  className={`flex-1 rounded-sm ${i < 11 ? 'bg-[#16E2A8]/80' : 'bg-[#243042]'}`}
                />
              )
            )}
          </div>

          {/* Quick Demo Action (Confirmed in Phase 1) */}
          <div className="rounded-lg border border-[#202937] bg-[#10141A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#EDF1F7]">Explorar em demonstração rápida</p>
              <p className="text-xs text-[#8C99AD] mt-0.5">
                Abre os 12 módulos com dados fictícios de demonstração sem criar conta.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleQuickDemo}
              className="h-10 px-4 rounded-md border border-[#16E2A8]/60 bg-[#101E1A] text-[#16E2A8] text-sm font-semibold hover:bg-[#162B25] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Entrar em demonstração
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Gate Card */}
        <section
          aria-label="Gate de acesso do KONIG Voice"
          className="lg:col-span-6 rounded-lg border border-[#202937] bg-[#10141A] p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#16E2A8]" />
              <h2 className="text-lg font-semibold text-[#EDF1F7]">Gate de acesso</h2>
            </div>
            <span className="text-xs text-[#8C99AD]">Conta · Convite · Consulta</span>
          </div>

          {/* Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Modos de acesso ao estúdio"
            className="grid grid-cols-3 gap-1 p-1 rounded-md border border-[#202937] bg-[#090B0E]"
          >
            {(
              [
                ['login', 'Entrar'],
                ['invite', 'Convite / Licença'],
                ['consult', 'Sob consulta'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => {
                  setTab(key);
                  setFormError(null);
                }}
                className={`h-9 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap px-2 ${
                  tab === key
                    ? 'bg-[#151D27] text-[#16E2A8]'
                    : 'text-[#8C99AD] hover:text-[#EDF1F7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {statusError && (
            <div
              role="alert"
              className="rounded-md border border-[#7F5A2A] bg-[#1E1711] px-3.5 py-2.5 text-xs text-[#F2D3A6] flex items-center justify-between gap-3"
            >
              <span>{statusError}</span>
              <button
                type="button"
                onClick={loadGateStatus}
                className="font-semibold text-[#16E2A8] hover:text-[#2FF0B8] cursor-pointer whitespace-nowrap"
              >
                Tentar de novo
              </button>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-md border border-[#7F2A31] bg-[#1E1114] px-3.5 py-2.5 text-xs text-[#F2A6AC]"
            >
              {formError}
            </div>
          )}

          {/* Tab 1: Invite / License Code */}
          {tab === 'invite' && (
            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="gate-invite-code" className="block text-xs font-medium text-[#B8C2D1]">
                  Código de convite ou licença
                </label>
                <input
                  id="gate-invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Digite seu código de convite ou licença"
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] font-mono text-sm text-[#EDF1F7]"
                />
                <p className="text-[11px] text-[#6E7C91]">
                  Códigos de convite são emitidos dentro do sistema; convite de administrador, só pelo superadmin. Para explorar sem código, utilize o atalho de demonstração rápida ao lado.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="gate-invite-name" className="block text-xs font-medium text-[#B8C2D1]">
                    Seu nome
                  </label>
                  <input
                    id="gate-invite-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Nome do operador"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="gate-invite-email" className="block text-xs font-medium text-[#B8C2D1]">
                    E-mail (será seu login)
                  </label>
                  <input
                    id="gate-invite-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="voce@empresa.com"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="gate-invite-password" className="block text-xs font-medium text-[#B8C2D1]">
                    Crie sua senha (mín. 8)
                  </label>
                  <input
                    id="gate-invite-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="gate-invite-password-confirm" className="block text-xs font-medium text-[#B8C2D1]">
                    Repita a senha
                  </label>
                  <input
                    id="gate-invite-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={invitePasswordConfirm}
                    onChange={(e) => setInvitePasswordConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#6E7C91]">
                O convite cria sua conta: depois você entra na aba Entrar com esse e-mail e essa senha.
              </p>

              <label className="flex items-start gap-3 text-xs text-[#B8C2D1] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={responsibleAccepted}
                  onChange={(e) => setResponsibleAccepted(e.target.checked)}
                  className="h-4 w-4 mt-0.5 accent-[#16E2A8]"
                />
                <span>
                  Aceito a política de uso responsável da voz da KONIG Voice — Bravo Labs e comprometo-me a clonar somente vozes próprias ou formalmente autorizadas.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-md bg-[#16E2A8] text-[#07130F] font-semibold text-sm hover:bg-[#2FF0B8] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Validando convite...' : 'Ativar licença e entrar'}
              </button>
            </form>
          )}

          {/* Tab 2: Account Login / First-Run Admin Claim */}
          {tab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {bootstrapRequired && (
                <div className="rounded-md border border-[#203830] bg-[#0D1916] px-3.5 py-2.5 text-xs text-[#B4E8D7]">
                  Primeiro acesso do dono: crie a conta do SUPERADMIN com o código do dono definido no servidor. Depois disso o bootstrap fecha; admin só por convite do superadmin lá dentro.
                </div>
              )}
              {bootstrapMode === 'locked' && (
                <div className="rounded-md border border-[#203830] bg-[#0D1916] px-3.5 py-2.5 text-xs text-[#B4E8D7]">
                  Acesso somente para contas existentes. Administrador só entra por convite do superadmin; não existe cadastro público de admin.
                </div>
              )}

              {bootstrapRequired && (
                <div className="space-y-1.5">
                  <label htmlFor="gate-login-name" className="block text-xs font-medium text-[#B8C2D1]">
                    Nome do superadmin (dono)
                  </label>
                  <input
                    id="gate-login-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder="Ex.: Coordenação Bravo Labs"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="gate-login-email" className="block text-xs font-medium text-[#B8C2D1]">
                  E-mail
                </label>
                <input
                  id="gate-login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="operador@example.com"
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="gate-login-password" className="block text-xs font-medium text-[#B8C2D1]">
                  Senha {bootstrapRequired ? '(mínimo 8 caracteres)' : ''}
                </label>
                <div className="relative">
                  <input
                    id="gate-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={bootstrapRequired ? 'new-password' : 'current-password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 px-3 pr-10 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8C99AD] hover:text-[#EDF1F7] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {bootstrapRequired && (
                <div className="space-y-1.5">
                  <label htmlFor="gate-login-password-confirm" className="block text-xs font-medium text-[#B8C2D1]">
                    Repita a senha
                  </label>
                  <input
                    id="gate-login-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={loginPasswordConfirm}
                    onChange={(e) => setLoginPasswordConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
              )}

              {bootstrapMode === 'passcode' && (
                <div className="space-y-1.5">
                  <label htmlFor="gate-admin-code" className="block text-xs font-medium text-[#B8C2D1]">
                    Código do dono (bootstrap do superadmin)
                  </label>
                  <input
                    id="gate-admin-code"
                    type="password"
                    required={bootstrapRequired}
                    autoComplete="off"
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    placeholder="Código definido no servidor"
                    className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                  <p className="text-[11px] text-[#6E7C91]">
                    Código definido pelo dono fora do código (secret do servidor). Serve só para criar o superadmin uma única vez; não é login.
                  </p>
                </div>
              )}

              {bootstrapRequired ? (
                <label className="flex items-start gap-3 text-xs text-[#B8C2D1] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={responsibleAccepted}
                    onChange={(e) => setResponsibleAccepted(e.target.checked)}
                    className="h-4 w-4 mt-0.5 accent-[#16E2A8]"
                  />
                  <span>
                    Confirmo o cumprimento das diretrizes de consentimento e uso responsável da voz da Bravo Labs.
                  </span>
                </label>
              ) : (
                <p className="text-[11px] text-[#6E7C91] pt-1">
                  Ao entrar, você confirma as diretrizes de consentimento e uso responsável da voz da Bravo Labs.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-md bg-[#16E2A8] text-[#07130F] font-semibold text-sm hover:bg-[#2FF0B8] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Autenticando...'
                  : bootstrapRequired
                  ? 'Criar superadmin e entrar'
                  : 'Entrar no estúdio'}
              </button>
            </form>
          )}

          {/* Tab 3: Access on Request (no invented prices) */}
          {tab === 'consult' && (
            reqSubmitted ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#16E2A8] mx-auto" />
                <h3 className="text-base font-semibold text-[#EDF1F7]">
                  Solicitação registrada sob consulta
                </h3>
                <p className="text-xs text-[#8C99AD] max-w-sm mx-auto leading-relaxed">
                  A equipe da Bravo Labs avaliará o escopo de licença e volume de produção vocal para liberar seu convite de acesso.
                </p>
                <button
                  type="button"
                  onClick={() => setReqSubmitted(false)}
                  className="text-xs font-medium text-[#16E2A8] hover:text-[#2FF0B8] cursor-pointer"
                >
                  Enviar nova solicitação
                </button>
              </div>
            ) : (
              <form onSubmit={handleConsultSubmit} className="space-y-3.5">
                <p className="text-xs text-[#8C99AD] leading-relaxed">
                  O licenciamento do KONIG Voice é estruturado sob consulta conforme operação, volume de créditos e requisitos de consentimento.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Nome completo"
                    aria-label="Nome completo"
                    className="h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                  <input
                    type="email"
                    required
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="E-mail corporativo"
                    aria-label="E-mail corporativo"
                    className="h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                  />
                </div>
                <input
                  type="text"
                  value={reqOrg}
                  onChange={(e) => setReqOrg(e.target.value)}
                  placeholder="Empresa ou estúdio"
                  aria-label="Empresa ou estúdio"
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                />
                <textarea
                  rows={3}
                  required
                  value={reqUseCase}
                  onChange={(e) => setReqUseCase(e.target.value)}
                  placeholder="Descreva seu caso de uso (dublagem, audiobook, locução comercial, transcrição...)"
                  aria-label="Caso de uso pretendido"
                  className="w-full p-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]"
                />
                <label className="flex items-start gap-3 text-xs text-[#B8C2D1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={responsibleAccepted}
                    onChange={(e) => setResponsibleAccepted(e.target.checked)}
                    className="h-4 w-4 mt-0.5 accent-[#16E2A8]"
                  />
                  <span>
                    Concordo com a política de consentimento e uso responsável da voz da Bravo Labs.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-md bg-[#16E2A8] text-[#07130F] font-semibold text-sm hover:bg-[#2FF0B8] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Enviando solicitação...' : 'Solicitar acesso sob consulta'}
                </button>
              </form>
            )
          )}

          <div className="pt-3 border-t border-[#202937] flex items-center gap-2 text-[11px] text-[#6E7C91]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16E2A8] shrink-0" />
            <span>
              Sessões verificadas em Cloudflare KV (12h), token guardado só nesta aba e papéis superadmin, admin, operador e cliente.
            </span>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#202937] pl-5 sm:pl-8 pr-20 py-4 text-xs text-[#6E7C91] flex flex-wrap items-center justify-between gap-2">
        <span>KONIG Voice · Bravo Labs</span>
        <span>Uso responsável da voz · Licenciamento sob consulta</span>
      </footer>
    </div>
  );
};
