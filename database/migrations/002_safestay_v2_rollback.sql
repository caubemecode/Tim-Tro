-- =====================================================================
-- SAFESTAY MIGRATION 002 ROLLBACK SCRIPT
-- Safely reverts tables added in 002 without touching original v1 data.
-- WARNING: Only run if rolling back v2 features; voucher records will be dropped.
-- =====================================================================

USE [SafeStay];
GO

IF EXISTS (SELECT * FROM sys.tables WHERE name = 'LICHSUUUDAI') DROP TABLE [dbo].[LICHSUUUDAI];
IF EXISTS (SELECT * FROM sys.tables WHERE name = 'YEUCAUUUDAI') DROP TABLE [dbo].[YEUCAUUUDAI];
IF EXISTS (SELECT * FROM sys.tables WHERE name = 'UUDAITINDANG') DROP TABLE [dbo].[UUDAITINDANG];
IF EXISTS (SELECT * FROM sys.tables WHERE name = 'CHUONGTRINHUUDAI') DROP TABLE [dbo].[CHUONGTRINHUUDAI];
IF EXISTS (SELECT * FROM sys.tables WHERE name = 'CHATBOT_IDEMPOTENCY') DROP TABLE [dbo].[CHATBOT_IDEMPOTENCY];
IF EXISTS (SELECT * FROM sys.tables WHERE name = 'HANMUCCHAT') DROP TABLE [dbo].[HANMUCCHAT];
GO

PRINT N'>>> Rollback of v2 tables completed. Core v1 tables preserved.';
GO
