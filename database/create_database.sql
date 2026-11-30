-- =====================================================================
-- SAFESTAY SYSTEM - DATABASE CREATION SCRIPT
-- Project: "Tìm trọ an tâm – Ở ghép phù hợp"
-- Group: Kỹ thuật phần mềm - Đại học Công nghiệp Hà Nội (HaUI)
-- Target RDBMS: Microsoft SQL Server 2022
-- =====================================================================

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'SafeStay')
BEGIN
    CREATE DATABASE [SafeStay]
    COLLATE Vietnamese_CI_AS;
    PRINT N'>> Database SafeStay created successfully with collation Vietnamese_CI_AS.';
END
ELSE
BEGIN
    PRINT N'>> Database SafeStay already exists.';
END
GO

USE [SafeStay];
GO
