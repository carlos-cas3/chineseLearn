-- Crea una tarjeta de reconocimiento por palabra (D4, fase 1).
-- Reejecutable: no duplica gracias a UNIQUE(word_id, direction).
begin;

insert into card (word_id, direction)
select id, 'recognition'
from word
where hsk_level = 1
on conflict (word_id, direction) do nothing;

commit;
