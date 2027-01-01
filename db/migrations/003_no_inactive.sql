-- The access table now lists only people above viewer. Inactive rows become viewers.
delete from access where not active;
alter table access drop column active;
