-- Corrects four sentences of the starter material in the accounts that have it already. The ids
-- stay, so nothing is written anew, and the tutor's search picks up the new text by itself.
-- The source of the text is src/server/starter/material.
do $$
declare
  c record;
begin
  for c in
    select * from (values
      -- Many ministers leave the Knesset while they serve.
      ('ורוב השרים הם גם חברי כנסת', 'וראש הממשלה וחלק מהשרים הם גם חברי כנסת'),
      -- The law of 2014 on food in schools names the minister of education.
      ('שר הבריאות מתקין תקנות שמפרטות מה מותר למכור',
       'שר החינוך מתקין תקנות שמפרטות מה מותר למכור'),
      -- The change of 2025 was repealed in December 2026.
      ('הכנסת שינתה בשנת 2025 את הרכב הוועדה לבחירת שופטים, ולכן כדאי לבדוק מה ההרכב המעודכן.',
       'בוועדה לבחירת שופטים יש תשעה חברים: שלושה שופטים של בית המשפט העליון, שני שרים, שני חברי כנסת ושני נציגים של לשכת עורכי הדין.'),
      -- Worship together is a right of a group too.
      ('חופש הדת הוא זכות קבוצתית.', 'חופש הדת הוא רק זכות קבוצתית.')
    ) as t (old, new)
  loop
    update public.document_facts f
      set statement = replace(statement, c.old, c.new), quote = replace(quote, c.old, c.new)
      from public.uploaded_documents d
      where d.id = f.document_id and d.content_hash = 'starter-material'
        and position(c.old in f.statement) > 0;
    update public.knowledge_statements s
      set text = replace(s.text, c.old, c.new)
      from public.knowledge_statement_facts sf
      join public.document_facts f on f.id = sf.fact_id
      join public.uploaded_documents d on d.id = f.document_id
      where sf.statement_id = s.id and d.content_hash = 'starter-material'
        and position(c.old in s.text) > 0;
    update public.document_pages p
      set text = replace(p.text, c.old, c.new)
      from public.uploaded_documents d
      where d.id = p.document_id and d.content_hash = 'starter-material'
        and position(c.old in p.text) > 0;
    update public.document_sections s
      set text = replace(s.text, c.old, c.new)
      from public.uploaded_documents d
      where d.id = s.document_id and d.content_hash = 'starter-material'
        and position(c.old in s.text) > 0;
    update public.lesson_contents l
      set content = replace(l.content::text, c.old, c.new)::jsonb
      where l.is_starter and position(c.old in l.content::text) > 0;
  end loop;
end;
$$;
