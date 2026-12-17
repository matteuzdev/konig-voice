import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import type { StudioUser } from '../../../shared/types';

/**
 * KONIG Voice — Seção SUPERADMIN (dono).
 * Convite de admin (só daqui), usuários/papéis, convites, auditoria de
 * acesso, sessões/revogar, créditos/ledger, motores/licenças,
 * kill-switch de jobs e saúde do sistema. O back barra quem não é
 * superadmin (403) e audita cada ação; esta tela é só a vitrine humana.
 */

type Overview = Awaited<ReturnType<typeof apiClient.getSuperadminOverview>>;

interface Props {
  user: StudioUser;
  onNotify: (
    title: string,
    description?: string,
    tone?: 'info' | 'success' | 'warning' | 'error'
  ) => void;
  onDataChanged: () => void;
}

const card = 'rounded-lg border border-[#202937] bg-[#0C0F14] p-4 space-y-3';
const label = 'block text-xs font-medium text-[#B8C2D1]';
const input =
  'w-full h-10 px-3 rounded-md border border-[#253142] bg-[#090B0E] text-sm text-[#EDF1F7]';
const btn =
  'h-10 px-4 rounded-md bg-[#16E2A8] text-[#07130F] font-semibold text-sm hover:bg-[#2FF0B8] transition-colors cursor-pointer disabled:opacity-50';
const btnGhost =
  'h-8 px-3 rounded-md border border-[#253142] text-xs text-[#B8C2D1] hover:text-[#EDF1F7] cursor-pointer disabled:opacity-50';
const title = 'text-sm font-semibold text-[#EDF1F7]';
const muted = 'text-xs text-[#8C99AD]';

function randomInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `KONIG-${hex}`;
}

export function SuperadminModule({ user, onNotify, onDataChanged }: Props) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [inviteCode, setInviteCode] = useState(randomInviteCode);
  const [inviteLabel, setInviteLabel] = useState('Convite de administrador');
  const [inviteRole, setInviteRole] = useState<'admin' | 'operador' | 'cliente'>('admin');
  const [inviteMaxUses, setInviteMaxUses] = useState(1);

  const [creditAmount, setCreditAmount] = useState('');
  const [creditReason, setCreditReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiClient.getSuperadminOverview());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar a seção superadmin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<void>, okTitle: string, okDesc?: string) => {
    setBusy(true);
    try {
      await fn();
      onNotify(okTitle, okDesc, 'success');
      await load();
      onDataChanged();
    } catch (err) {
      onNotify('Ação barrada', err instanceof Error ? err.message : 'Erro inesperado.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className={muted}>Carregando a sala do superadmin…</p>;
  if (error || !data) {
    return (
      <div className={card}>
        <p className="text-sm text-[#F2B8B5]">{error || 'Sem dados.'}</p>
        <button type="button" className={btnGhost} onClick={() => void load()}>
          Tentar de novo
        </button>
      </div>
    );
  }

  const { health } = data;

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-[#EDF1F7]">Superadmin — sala do dono</h2>
        <p className={muted}>
          {user.name} ({user.email}). Admin só nasce de convite seu aqui dentro; admin comum não
          cria admin e ninguém convida superadmin. Toda ação desta tela fica na auditoria.
        </p>
      </header>

      {/* Saúde do sistema */}
      <section className={card} aria-label="Saúde do sistema">
        <h3 className={title}>Saúde do sistema</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div>Runtime<br /><strong>{health.runtimeMode}</strong></div>
          <div>Repositório<br /><strong>{health.repositoryMode}</strong></div>
          <div>Chatterbox (MIT)<br /><strong>{health.chatterboxConfigured ? 'configurado' : 'aguardando integração'}</strong></div>
          <div>Bootstrap<br /><strong>{health.bootstrapClosed ? 'fechado (superadmin existe)' : 'aberto p/ dono'}</strong></div>
          <div>D1<br /><strong>{health.bindings.d1 ? 'ligado' : 'ausente'}</strong></div>
          <div>KV sessões<br /><strong>{health.bindings.sessionKv ? 'ligado' : 'ausente'}</strong></div>
          <div>R2 áudios<br /><strong>{health.bindings.r2 ? 'ligado' : 'ausente'}</strong></div>
          <div>Fila (Queues)<br /><strong>{health.bindings.queue ? 'ligada' : 'ausente'}</strong></div>
        </div>
        <p className={muted}>
          Usuários por papel: {Object.entries(data.usersByRole).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'nenhum'}.
          Jobs por status: {Object.entries(data.jobsByStatus).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'nenhum'}.
        </p>
      </section>

      {/* Convite de admin */}
      <section className={card} aria-label="Convidar administrador">
        <h3 className={title}>Convidar (admin só daqui)</h3>
        <form
          className="grid md:grid-cols-5 gap-3 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              async () => {
                await apiClient.createInvite({
                  code: inviteCode.trim().toUpperCase(),
                  label: inviteLabel,
                  grantedRole: inviteRole,
                  maxUses: Math.max(1, inviteMaxUses),
                });
                setInviteCode(randomInviteCode());
              },
              'Convite criado',
              `Código ${inviteCode.trim().toUpperCase()} com papel ${inviteRole}. Entregue só para a pessoa certa.`
            );
          }}
        >
          <div className="space-y-1.5">
            <label className={label} htmlFor="sa-invite-code">Código</label>
            <input id="sa-invite-code" className={input} value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)} required minLength={6} />
          </div>
          <div className="space-y-1.5">
            <label className={label} htmlFor="sa-invite-label">Rótulo</label>
            <input id="sa-invite-label" className={input} value={inviteLabel}
              onChange={(e) => setInviteLabel(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className={label} htmlFor="sa-invite-role">Papel concedido</label>
            <select id="sa-invite-role" className={input} value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as typeof inviteRole)}>
              <option value="admin">Administrador</option>
              <option value="operador">Operador</option>
              <option value="cliente">Cliente</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className={label} htmlFor="sa-invite-uses">Usos máximos</label>
            <input id="sa-invite-uses" type="number" min={1} max={50} className={input}
              value={inviteMaxUses} onChange={(e) => setInviteMaxUses(Number(e.target.value))} />
          </div>
          <button type="submit" className={btn} disabled={busy}>Criar convite</button>
        </form>

        <ul className="divide-y divide-[#1A2230]">
          {data.invites.map((inv) => (
            <li key={inv.id} className="py-2 flex flex-wrap items-center gap-3 text-sm">
              <code className="text-[#16E2A8]">{inv.code}</code>
              <span>{inv.label}</span>
              <span className={muted}>{inv.grantedRole} · {inv.usedCount}/{inv.maxUses} usos · {inv.status}</span>
              {inv.status === 'active' && (
                <button type="button" className={btnGhost} disabled={busy}
                  onClick={() => void run(async () => { await apiClient.revokeSuperadminInvite(inv.id); }, 'Convite revogado')}>
                  Revogar
                </button>
              )}
            </li>
          ))}
          {data.invites.length === 0 && <li className={muted}>Nenhum convite emitido ainda.</li>}
        </ul>
      </section>

      {/* Usuários e papéis */}
      <section className={card} aria-label="Usuários e papéis">
        <h3 className={title}>Usuários e papéis</h3>
        <ul className="divide-y divide-[#1A2230]">
          {data.users.map((u) => (
            <li key={u.id} className="py-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium">{u.name}</span>
              <span className={muted}>{u.email} · {u.role} · {u.status}</span>
              {u.role !== 'superadmin' && (
                <>
                  <select aria-label={`Papel de ${u.email}`} className="h-8 px-2 rounded-md border border-[#253142] bg-[#090B0E] text-xs"
                    value={u.role} disabled={busy}
                    onChange={(e) => void run(
                      async () => { await apiClient.updateSuperadminUser(u.id, { role: e.target.value as 'admin' | 'operador' | 'cliente' }); },
                      'Papel atualizado', 'Sessões antigas da pessoa foram revogadas.'
                    )}>
                    <option value="admin">Administrador</option>
                    <option value="operador">Operador</option>
                    <option value="cliente">Cliente</option>
                  </select>
                  <button type="button" className={btnGhost} disabled={busy}
                    onClick={() => void run(
                      async () => {
                        await apiClient.updateSuperadminUser(u.id, {
                          status: u.status === 'active' ? 'suspended' : 'active',
                        });
                      },
                      u.status === 'active' ? 'Conta suspensa' : 'Conta reativada'
                    )}>
                    {u.status === 'active' ? 'Suspender' : 'Reativar'}
                  </button>
                  <button type="button" className={btnGhost} disabled={busy}
                    onClick={() => void run(
                      async () => { await apiClient.revokeSuperadminSession({ userId: u.id }); },
                      'Sessões revogadas'
                    )}>
                    Derrubar sessões
                  </button>
                </>
              )}
            </li>
          ))}
          {data.users.length === 0 && <li className={muted}>Nenhum usuário cadastrado.</li>}
        </ul>
      </section>

      {/* Sessões */}
      <section className={card} aria-label="Sessões ativas">
        <h3 className={title}>Sessões ativas ({data.sessions.length})</h3>
        <ul className="divide-y divide-[#1A2230]">
          {data.sessions.map((sess) => (
            <li key={sess.sessionKey} className="py-2 flex flex-wrap items-center gap-3 text-sm">
              <span>{sess.email}</span>
              <span className={muted}>{sess.role} · expira {new Date(sess.expiresAt).toLocaleString('pt-BR')}</span>
              <button type="button" className={btnGhost} disabled={busy}
                onClick={() => void run(
                  async () => { await apiClient.revokeSuperadminSession({ sessionKey: sess.sessionKey }); },
                  'Sessão revogada'
                )}>
                Revogar
              </button>
            </li>
          ))}
          {data.sessions.length === 0 && <li className={muted}>Nenhuma sessão registrada no índice.</li>}
        </ul>
      </section>

      {/* Créditos e ledger */}
      <section className={card} aria-label="Créditos e ledger">
        <h3 className={title}>Créditos e ledger</h3>
        <p className={muted}>
          Saldo {data.credits.balance.toLocaleString('pt-BR')} · limite mensal{' '}
          {data.credits.monthlyLimit.toLocaleString('pt-BR')} · reservado{' '}
          {data.credits.reserved.toLocaleString('pt-BR')}
        </p>
        <form
          className="grid md:grid-cols-3 gap-3 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              async () => {
                await apiClient.adjustSuperadminCredits({
                  amount: Math.trunc(Number(creditAmount)),
                  reason: creditReason,
                });
                setCreditAmount('');
                setCreditReason('');
              },
              'Créditos ajustados', 'Ajuste gravado no ledger e na auditoria.'
            );
          }}
        >
          <div className="space-y-1.5">
            <label className={label} htmlFor="sa-credit-amount">Ajuste (+ concede, − debita)</label>
            <input id="sa-credit-amount" type="number" className={input} value={creditAmount}
              onChange={(e) => setCreditAmount(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className={label} htmlFor="sa-credit-reason">Motivo (obrigatório)</label>
            <input id="sa-credit-reason" className={input} value={creditReason}
              onChange={(e) => setCreditReason(e.target.value)} required minLength={4} />
          </div>
          <button type="submit" className={btn} disabled={busy}>Ajustar créditos</button>
        </form>
        <ul className="divide-y divide-[#1A2230]">
          {data.ledger.slice(0, 15).map((entry) => (
            <li key={entry.id} className="py-2 flex flex-wrap gap-3 text-sm">
              <span className={entry.amount >= 0 ? 'text-[#16E2A8]' : 'text-[#F2B8B5]'}>
                {entry.amount >= 0 ? '+' : ''}{entry.amount.toLocaleString('pt-BR')}
              </span>
              <span>{entry.reason}</span>
              <span className={muted}>saldo {entry.balanceAfter.toLocaleString('pt-BR')} · {new Date(entry.createdAt).toLocaleString('pt-BR')}</span>
            </li>
          ))}
          {data.ledger.length === 0 && <li className={muted}>Ledger vazio.</li>}
        </ul>
      </section>

      {/* Motores e licenças */}
      <section className={card} aria-label="Motores e licenças">
        <h3 className={title}>Motores e licenças</h3>
        <ul className="divide-y divide-[#1A2230]">
          {data.engines.map((eng) => (
            <li key={eng.id} className="py-2 flex flex-wrap gap-3 text-sm">
              <span className="font-medium">{eng.name}</span>
              <span className={muted}>
                {eng.licenseModel} · escopo {eng.licenseScope} · {eng.status}
                {eng.endpointConfigured ? ' · endpoint ligado' : ' · sem endpoint'}
              </span>
            </li>
          ))}
          {data.engines.length === 0 && <li className={muted}>Nenhum motor cadastrado.</li>}
        </ul>
      </section>

      {/* Kill-switch de jobs */}
      <section className={card} aria-label="Kill-switch de jobs">
        <h3 className={title}>Kill-switch de jobs</h3>
        <p className={muted}>
          Estado: <strong className={health.jobsKillSwitch ? 'text-[#F2B8B5]' : 'text-[#16E2A8]'}>
            {health.jobsKillSwitch ? 'LIGADO — nenhum job novo entra' : 'desligado — fila normal'}
          </strong>
        </p>
        <div className="flex flex-wrap gap-3">
          {!health.jobsKillSwitch ? (
            <>
              <button type="button" className={btn} disabled={busy}
                onClick={() => void run(
                  async () => { await apiClient.setJobsKillSwitch({ enabled: true }); },
                  'Kill-switch ligado', 'Jobs novos barrados; os atuais seguem.'
                )}>
                Ligar kill-switch
              </button>
              <button type="button" className={btnGhost} disabled={busy}
                onClick={() => void run(
                  async () => { await apiClient.setJobsKillSwitch({ enabled: true, cancelActive: true }); },
                  'Kill-switch ligado e fila cancelada', 'Créditos reservados foram estornados.'
                )}>
                Ligar e cancelar jobs ativos
              </button>
            </>
          ) : (
            <button type="button" className={btn} disabled={busy}
              onClick={() => void run(
                async () => { await apiClient.setJobsKillSwitch({ enabled: false }); },
                'Kill-switch desligado', 'Fila liberada.'
              )}>
              Desligar kill-switch
            </button>
          )}
        </div>
        <ul className="divide-y divide-[#1A2230]">
          {data.recentJobs.slice(0, 10).map((job) => (
            <li key={job.id} className="py-2 flex flex-wrap gap-3 text-sm">
              <span>{job.title}</span>
              <span className={muted}>{job.module} · {job.status} · {job.creditsReserved} créditos reservados</span>
            </li>
          ))}
          {data.recentJobs.length === 0 && <li className={muted}>Nenhum job registrado.</li>}
        </ul>
      </section>

      {/* Auditoria */}
      <section className={card} aria-label="Auditoria de acesso">
        <h3 className={title}>Auditoria de acesso</h3>
        <ul className="divide-y divide-[#1A2230]">
          {data.audit.map((entry) => (
            <li key={entry.id} className="py-2 text-sm">
              <code className="text-[#16E2A8]">{entry.action}</code>{' '}
              <span>{entry.actorEmail} → {entry.target}</span>
              <div className={muted}>
                {entry.detail} · {new Date(entry.createdAt).toLocaleString('pt-BR')}
              </div>
            </li>
          ))}
          {data.audit.length === 0 && <li className={muted}>Nenhum evento auditado ainda.</li>}
        </ul>
      </section>
    </div>
  );
}
