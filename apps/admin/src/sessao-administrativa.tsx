import { useEffect, useState } from 'react';
import { FilaModeracao, type MunicipioModeracao } from './fila-moderacao';

type Acesso =
  | { estado: 'consultando' | 'sem-sessao' | 'indisponivel' }
  | { estado: 'ativa'; expiraEm: string; mfaRecente: boolean; municipiosModeracao: MunicipioModeracao[] };

const caminhoSessao = '/v1/admin/sessao';
const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function municipioValido(valor: unknown): valor is MunicipioModeracao {
  if (!valor || typeof valor !== 'object') return false;
  const { id, nome, uf } = valor as Partial<MunicipioModeracao>;
  return typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
    && typeof nome === 'string' && typeof uf === 'string';
}

export function SessaoAdministrativa() {
  const [acesso, setAcesso] = useState<Acesso>({ estado: 'consultando' });
  const [erro, setErro] = useState(false);
  const [encerrando, setEncerrando] = useState(false);

  useEffect(() => {
    const controle = new AbortController();
    async function consultar() {
      try {
        const resposta = await fetch(caminhoSessao, { cache: 'no-store', signal: controle.signal });
        if (resposta.status === 401) {
          setAcesso({ estado: 'sem-sessao' });
          return;
        }
        if (resposta.ok) {
          const dados: unknown = await resposta.json();
          if (dados && typeof dados === 'object' && 'expiraEm' in dados && 'mfaRecente' in dados
            && typeof dados.expiraEm === 'string' && Number.isFinite(Date.parse(dados.expiraEm))
            && typeof dados.mfaRecente === 'boolean' && 'municipiosModeracao' in dados
            && Array.isArray(dados.municipiosModeracao) && dados.municipiosModeracao.every(municipioValido)) {
            setAcesso({
              estado: 'ativa', expiraEm: dados.expiraEm, mfaRecente: dados.mfaRecente,
              municipiosModeracao: dados.municipiosModeracao,
            });
            return;
          }
        }
        setAcesso({ estado: 'indisponivel' });
      } catch {
        if (!controle.signal.aborted) setAcesso({ estado: 'indisponivel' });
      }
    }
    void consultar();
    return () => controle.abort();
  }, []);

  async function sair() {
    setEncerrando(true);
    setErro(false);
    try {
      const resposta = await fetch(caminhoSessao, { method: 'DELETE', cache: 'no-store' });
      if (resposta.status !== 204) throw new Error('Falha ao encerrar sessão.');
      setAcesso({ estado: 'sem-sessao' });
    } catch {
      setErro(true);
    } finally {
      setEncerrando(false);
    }
  }

  return (
    <section className="cartao acesso-admin" aria-labelledby="acesso-admin">
      <h2 id="acesso-admin">Acesso administrativo</h2>
      <div role="status">
        {acesso.estado === 'consultando' && <p>Verificando sessão…</p>}
        {acesso.estado === 'indisponivel' && <p>Serviço de sessão indisponível no momento.</p>}
        {acesso.estado === 'sem-sessao' && <p>Nenhuma sessão iniciada. A entrada pelo provedor de identidade ainda está em integração.</p>}
        {acesso.estado === 'ativa' && (
          <>
            <p>Sessão ativa até <time dateTime={acesso.expiraEm}>{dataHora.format(new Date(acesso.expiraEm))}</time>.</p>
            <p>{acesso.mfaRecente ? 'MFA recente verificado.' : 'As decisões de moderação exigem nova verificação de MFA.'}</p>
          </>
        )}
      </div>
      {acesso.estado === 'ativa' && (
        <button className="sair-admin" type="button" onClick={() => void sair()} disabled={encerrando}>
          {encerrando ? 'Encerrando…' : 'Encerrar sessão'}
        </button>
      )}
      {erro && <p role="alert">Não foi possível encerrar a sessão. Tente novamente.</p>}
      {acesso.estado === 'ativa' && acesso.mfaRecente && <FilaModeracao municipios={acesso.municipiosModeracao} />}
    </section>
  );
}
