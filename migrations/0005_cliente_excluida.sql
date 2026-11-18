-- Exclusão de cliente a pedido (LGPD).
-- A cliente não é apagada de verdade porque os atendimentos dela fazem parte do
-- financeiro. Em vez disso, nome, WhatsApp e observações são apagados (anonimizados)
-- e a ficha some das listas. Só acrescenta: nenhum dado existente muda.
ALTER TABLE clients ADD COLUMN deleted_at TEXT;
