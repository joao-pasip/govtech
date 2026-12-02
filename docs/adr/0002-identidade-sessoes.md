# Identidade e sessões revogáveis

Status **proposta em validação**. Referências [FND-03](../ROADMAP.md) e [RBAC](../RBAC.md).

O schema `auth` mantém a conta global, os identificadores por provedor e as sessões. O token opaco tem 32 bytes aleatórios. O servidor persiste seu hash SHA-256 e verifica em cada consulta se a sessão está vigente, se não foi revogada e se a conta está ativa e verificada. O prazo é definido pelo chamador autenticado. A revogação de uma sessão é idempotente.

O fluxo HTTP ainda depende da escolha do provedor ou mecanismo de credenciais, recuperação de conta, cookie seguro same-origin, política de expiração, MFA e convites. A operação de suspensão ou reativação de conta deve revogar suas sessões existentes na mesma transação. A autorização municipal deve continuar derivada dos vínculos vigentes.

[Node.js Crypto](https://nodejs.org/api/crypto.html) · [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
