import React, { useEffect, useState } from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import type { CreditLedgerEntry, CreditSummary, VoiceEngine } from '../../../shared/types';
import { calculateCreditUsagePct } from '../../../shared/studioLogic';
import { apiClient } from '../../services/apiClient';
import { formatDateTimePt } from '../../utils/statusLabels';

interface EnginesLicensesModuleProps {
  credits: CreditSummary;
  licenseType: 'pessoal' | 'comercial';
}

export const EnginesLicensesModule: React.FC<EnginesLicensesModuleProps> = ({
  credits,
  licenseType,
}) => {
  const [engines, setEngines] = useState<VoiceEngine[]>([]);
  const [ledger, setLedger] = useState<CreditLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([apiClient.getEngines(), apiClient.getCreditLedger()])
      .then(([engRes, ledRes]) => {
        if (!active) return;
        setEngines(engRes.engines);
        setLedger(ledRes.ledger);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [credits.balance, credits.reserved]);

  const usagePct = calculateCreditUsagePct(credits);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-[#8C99AD]">Arquitetura de Motores · Licenciamento e Governança</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Motores e licenças</h1>
        <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
          Consulte os adaptadores de inferência configurados no Worker, o escopo de licença do workspace, o saldo auditável no ledger de créditos e as regras de uso responsável.
        </p>
      </div>

      {/* License & Credit Limits */}
      <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 grid grid-cols-1 md:grid-cols-4 gap-5">
        <div>
          <p className="text-xs text-[#8C99AD]">Licença ativa do workspace</p>
          <p className="text-lg font-semibold text-[#16E2A8] mt-1 capitalize">{licenseType}</p>
          <p className="text-xs text-[#8C99AD] mt-1">
            {licenseType === 'comercial'
              ? 'Autorizada para produções comerciais sob contrato Bravo Labs.'
              : 'Uso interno, testes e validação editorial.'}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#8C99AD]">Saldo disponível</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#EDF1F7] mt-1">
            {credits.balance.toLocaleString('pt-BR')}
          </p>
          <p className="text-xs text-[#8C99AD] mt-1 font-mono tabular-nums">
            Limite do ciclo: {credits.monthlyLimit.toLocaleString('pt-BR')}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#8C99AD]">Consumido e reservado</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#EDF1F7] mt-1">
            {(credits.usedThisCycle + credits.reserved).toLocaleString('pt-BR')}
          </p>
          <p className="text-xs text-[#8C99AD] mt-1 font-mono tabular-nums">
            {credits.usedThisCycle.toLocaleString('pt-BR')} debitados ·{' '}
            {credits.reserved.toLocaleString('pt-BR')} reservados
          </p>
        </div>

        <div className="flex flex-col justify-center">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-[#8C99AD]">Utilização do ciclo</span>
            <span className="font-mono tabular-nums text-[#EDF1F7]">{usagePct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#1B2330] overflow-hidden">
            <div className="h-full bg-[#16E2A8]" style={{ width: `${usagePct}%` }} />
          </div>
          <p className="text-xs text-[#6E7C91] mt-2">
            Expansão de cota e licenciamento adicional sob consulta com a Bravo Labs.
          </p>
        </div>
      </section>

      {/* Engine Cards */}
      <section aria-labelledby="engines-list-heading" className="space-y-4">
        <h2 id="engines-list-heading" className="text-lg font-semibold text-[#EDF1F7]">
          Adaptadores de voz e processamento
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-44 rounded-lg border border-[#202937] bg-[#10141A] p-5" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {engines.map((eng) => (
              <article
                key={eng.id}
                className="rounded-lg border border-[#202937] bg-[#10141A] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#8C99AD]">
                        {eng.category} · <span className="font-mono">{eng.code}</span>
                      </p>
                      <h3 className="text-base font-semibold text-[#EDF1F7] mt-0.5 flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-[#16E2A8] shrink-0" />
                        {eng.name}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        eng.status === 'ready' ? 'text-[#16E2A8]' : 'text-[#E5A93C]'
                      }`}
                    >
                      {eng.status === 'ready' ? 'Conectado' : 'Aguardando integração'}
                    </span>
                  </div>

                  <p className="text-xs text-[#B8C2D1] leading-relaxed">{eng.notes}</p>

                  <p className="text-xs text-[#8C99AD]">
                    Licença: <span className="text-[#EDF1F7]">{eng.licenseModel}</span> · Escopo{' '}
                    <span className="text-[#EDF1F7]">{eng.licenseScope}</span>
                  </p>
                </div>

                <div className="pt-3 border-t border-[#1D2532] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#8C99AD] truncate max-w-sm">
                    {eng.capabilities.join(' · ')}
                  </span>
                  <span className="font-mono tabular-nums text-[#16E2A8] whitespace-nowrap">
                    {eng.creditCostPerUnit} créd. / {eng.unitLabel}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Credit Ledger Table */}
      <section aria-labelledby="ledger-heading" className="space-y-4">
        <h2 id="ledger-heading" className="text-lg font-semibold text-[#EDF1F7]">
          Extrato do ledger de créditos
        </h2>
        <div className="rounded-lg border border-[#202937] bg-[#10141A] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#202937] text-xs font-medium text-[#8C99AD]">
                <th className="py-3 px-4">Evento</th>
                <th className="py-3 px-4">Tipo</th>
                <th className="py-3 px-4 text-right">Movimentação</th>
                <th className="py-3 px-4 text-right">Saldo após</th>
                <th className="py-3 px-4 text-right">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A222E] text-sm">
              {ledger.map((row) => {
                const typeLabel =
                  row.entryType === 'grant'
                    ? 'Dotação'
                    : row.entryType === 'reserve'
                    ? 'Reserva'
                    : row.entryType === 'refund'
                    ? 'Estorno'
                    : 'Débito';
                const amtColor = row.amount >= 0 ? 'text-[#16E2A8]' : 'text-[#EDF1F7]';
                return (
                  <tr key={row.id} className="hover:bg-[#131922]">
                    <td className="py-3 px-4 text-[#EDF1F7]">{row.reason}</td>
                    <td className="py-3 px-4 text-xs text-[#8C99AD]">{typeLabel}</td>
                    <td className={`py-3 px-4 text-right font-mono text-xs tabular-nums ${amtColor}`}>
                      {row.amount > 0 ? `+${row.amount}` : row.amount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#B8C2D1]">
                      {row.balanceAfter.toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#8C99AD]">
                      {formatDateTimePt(row.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Responsible Use Policy */}
      <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#16E2A8]" />
          <h2 className="text-base font-semibold text-[#EDF1F7]">
            Regras de consentimento e uso responsável da voz
          </h2>
        </div>
        <ul className="space-y-2 text-sm text-[#B8C2D1] list-disc pl-5">
          <li>
            A clonagem vocal exige consentimento explícito e rastreável do titular registrado no Cloudflare D1 antes do enfileiramento.
          </li>
          <li>
            É proibida a personificação fraudulenta, desinformação ou uso comercial sem licença comercial ativa vinculada ao workspace.
          </li>
          <li>
            Todo disparo de inferência no serviço GPU Chatterbox (licença MIT) passa pelo controle de gate, papel RBAC e reserva prévia no ledger de créditos.
          </li>
        </ul>
      </section>
    </div>
  );
};
