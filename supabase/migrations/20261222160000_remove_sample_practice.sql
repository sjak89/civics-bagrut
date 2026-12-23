-- The shared questions and flashcards were samples from before students had material of their own,
-- and no teacher checked them. Practice now comes only from the student's documents.
-- They are hidden and not deleted, so that answers which were already given keep their scores.
update public.practice_questions set is_published = false where owner_id is null;
update public.flashcards set is_published = false where owner_id is null;
