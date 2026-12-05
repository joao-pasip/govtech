# Identidade e sessões revogáveis

Status **proposta em validação**. Referências [FND-03](../ROADMAP.md) e [RBAC](../RBAC.md).

O schema `auth` mantém a conta global, os identificadores por provedor e as sessões. O token opaco tem 32 bytes aleatórios. O servidor persiste seu hash SHA-256 e verifica em cada consulta se a sessão está vigente, se não foi revogada e se a conta está ativa e verificada. O prazo é definido pelo chamador autenticado. A revogação de uma sessão é idempotente.

O emissor interno de sessão de moderador exige uma identidade já vinculada por provedor e subject, conta ativa e verificada, concessão municipal vigente e prova de MFA recente. A sessão dura até oito horas. A moderação exige MFA nos últimos 15 minutos. A rota HTTP de sessão consulta a validade e permite sair, revogando o token no banco e limpando o cookie.

O próximo passo é escolher o provedor OIDC e integrar o fluxo de código com PKCE, state, nonce e validação criptográfica. A prova de MFA e seu instante devem vir de uma política verificável do provedor. A emissão do cookie fica no callback do servidor após essas verificações, com escopo same-origin. Recuperação de conta, convites e gestão de concessões permanecem pendentes. A suspensão ou reativação de conta deve revogar suas sessões existentes na mesma transação.

[Node.js Crypto](https://nodejs.org/api/crypto.html) · [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

O Admin já consulta e encerra sessões pela mesma origem. Para integrar o provedor, foi avaliado o [openid-client](https://github.com/panva/openid-client). O registro npm retornou `EACCES` neste ambiente. A adoção da biblioteca e a configuração do provedor ainda precisam ser validadas.

O emissor interno do cidadão aceita somente uma identidade de provedor e subject previamente vinculada a conta ativa e verificada. Essa sessão tem duração de até oito horas, sem prova de MFA. O portal consulta e encerra a sessão pela API autenticada e limpa o cookie no encerramento. O callback OIDC precisa chamar o emissor depois da validação completa do login.

A API tem um fluxo HTTP testável para o início de login e o callback. A transação dura cinco minutos, fica vinculada a cookie de navegador e é consumida uma vez. O fluxo entrega state, nonce, PKCE e URI fixa ao adaptador de identidade. O adaptador real e seu registro no servidor permanecem pendentes. A implementação atual de transações é local ao processo e exige armazenamento compartilhado ou afinidade de sessão antes de executar o login em múltiplas instâncias.
