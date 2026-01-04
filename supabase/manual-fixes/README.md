# Scripts SQL de Corrections Manuelles

Ce dossier contient les scripts SQL qui ont été créés pour effectuer des corrections manuelles temporaires sur la base de données. Ces scripts sont archivés ici pour référence historique.

## Scripts disponibles

### Scripts de correction des participants d'appels
- `ADD_CALL_ROOM_ID_COLUMN.sql` - Ajout de la colonne call_room_id
- `COMPLETE_FIX_CALL_PARTICIPANTS.sql` - Correction complète de la table call_participants
- `FINAL_FIX_CALL_PARTICIPANTS.sql` - Correction finale des participants
- `FIX_CALL_PARTICIPANTS_CALL_ID.sql` - Correction du call_id
- `FIX_CALL_PARTICIPANTS_TABLE.sql` - Correction générale de la table
- `FIX_CALL_TYPE_COLUMN.sql` - Correction de la colonne call_type
- `QUICK_FIX_CALL_PARTICIPANTS.sql` - Correction rapide des participants

### Scripts de correction de récursion RLS
- `FIX_RECURSION_NOW.sql` - Correction de la récursion
- `FINAL_FIX_RECURSION.sql` - Correction finale de la récursion
- `ULTIMATE_FIX_RECURSION.sql` - Correction ultime de la récursion
- `RUN_THIS_SQL_NOW.sql` - Script de correction d'urgence de la récursion

## Utilisation

Ces scripts ont été créés pour résoudre des problèmes spécifiques rencontrés lors du développement. Ils ne doivent **PAS** être exécutés à nouveau sans une compréhension complète de leur impact.

## Important

⚠️ Ces scripts sont archivés et ne sont plus maintenus. Les corrections qu'ils apportent ont probablement été intégrées dans les migrations officielles du dossier `supabase/migrations/`.

Pour toute nouvelle correction, créez plutôt une migration officielle dans `supabase/migrations/` en suivant la convention de nommage : `YYYYMMDDHHMMSS_description.sql`
