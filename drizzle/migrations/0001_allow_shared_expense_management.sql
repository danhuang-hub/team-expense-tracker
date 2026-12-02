GRANT SELECT, INSERT, DELETE ON public.expenses TO anon, authenticated;
GRANT UPDATE (status) ON public.expenses TO anon, authenticated;
GRANT ALL ON public.expenses TO service_role;

CREATE POLICY "App users can view expenses"
ON public.expenses
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "App users can update expense status"
ON public.expenses
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (status IN ('Pending', 'Approved', 'Rejected'));

CREATE POLICY "App users can delete expenses"
ON public.expenses
FOR DELETE
TO anon, authenticated
USING (true);