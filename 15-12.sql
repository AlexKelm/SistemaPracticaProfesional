-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: proyecto_test
-- ------------------------------------------------------
-- Server version	5.5.5-10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `cliente`
--

DROP TABLE IF EXISTS `cliente`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cliente` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `persona_id` int(11) NOT NULL,
  `razon_social` varchar(200) NOT NULL,
  `cuit` varchar(20) NOT NULL,
  `fecha_creacion` timestamp NOT NULL DEFAULT current_timestamp(),
  `activo` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_cliente_cuit` (`cuit`),
  KEY `fk_cliente_persona` (`persona_id`),
  CONSTRAINT `fk_cliente_persona` FOREIGN KEY (`persona_id`) REFERENCES `persona` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cliente`
--

LOCK TABLES `cliente` WRITE;
/*!40000 ALTER TABLE `cliente` DISABLE KEYS */;
INSERT INTO `cliente` VALUES (1,1,'Panadería La Nueva 2','20-12345678-9','2025-11-18 05:49:01',1),(3,7,'empresa x','20-12345678-7','2025-11-19 21:33:20',1),(4,8,'Demo - Ferretería Norte','30-00000001-5','2026-12-10 19:57:04',1),(5,9,'Demo - Taller Central','30-00000002-3','2026-12-10 19:57:04',1),(6,10,'Demo - Servicios del Litoral','20-00000001-9','2026-12-10 19:57:04',1);
/*!40000 ALTER TABLE `cliente` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orden_servicio`
--

DROP TABLE IF EXISTS `orden_servicio`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orden_servicio` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cliente_id` int(11) NOT NULL,
  `observacion` text DEFAULT NULL,
  `estado` enum('pendiente','en_proceso','completada','cancelada') DEFAULT 'pendiente',
  `prioridad` enum('baja','media','alta','urgente') DEFAULT 'media',
  `fecha_creacion` date NOT NULL,
  `fecha_servicio` date DEFAULT NULL,
  `fecha_completado` datetime DEFAULT NULL,
  `costo` decimal(10,2) DEFAULT 0.00,
  `tipo_servicio_id` int(11) NOT NULL,
  `tecnico_id` int(11) NOT NULL,
  `reclamos_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_orden_cliente` (`cliente_id`),
  KEY `idx_orden_estado` (`estado`),
  KEY `idx_orden_fecha_servicio` (`fecha_servicio`),
  KEY `idx_orden_tipo_servicio` (`tipo_servicio_id`),
  KEY `idx_orden_tecnico` (`tecnico_id`),
  KEY `idx_orden_reclamos` (`reclamos_id`),
  CONSTRAINT `fk_orden_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_orden_reclamos` FOREIGN KEY (`reclamos_id`) REFERENCES `reclamos` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_orden_tecnico` FOREIGN KEY (`tecnico_id`) REFERENCES `tecnico` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_orden_tipo` FOREIGN KEY (`tipo_servicio_id`) REFERENCES `tipo_servicio` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orden_servicio`
--

LOCK TABLES `orden_servicio` WRITE;
/*!40000 ALTER TABLE `orden_servicio` DISABLE KEYS */;
INSERT INTO `orden_servicio` VALUES (3,1,'arreglo 2','pendiente','baja','2025-11-18','2025-11-25',NULL,0.00,1,1,14),(4,1,'equipo dañado','pendiente','baja','2025-11-18','2025-11-27',NULL,10000.00,2,2,15),(5,4,'[DEMO-REPORTES] ORD-01 - Orden de ejemplo para reportes.','completada','alta','2026-10-26','2026-10-28','2026-10-30 16:00:00',18500.00,1,1,16),(6,4,'[DEMO-REPORTES] ORD-02 - Orden de ejemplo para reportes.','completada','media','2026-11-08','2026-11-10','2026-11-12 16:00:00',7200.00,2,2,17),(7,4,'[DEMO-REPORTES] ORD-03 - Orden de ejemplo para reportes.','pendiente','urgente','2026-12-07','2026-12-12',NULL,12000.00,3,1,18),(8,5,'[DEMO-REPORTES] ORD-04 - Orden de ejemplo para reportes.','completada','media','2026-11-01','2026-11-03','2026-11-05 16:00:00',9500.00,3,2,19),(9,5,'[DEMO-REPORTES] ORD-05 - Orden de ejemplo para reportes.','en_proceso','alta','2026-12-02','2026-12-07',NULL,6300.00,1,1,20),(10,6,'[DEMO-REPORTES] ORD-06 - Orden de ejemplo para reportes.','pendiente','baja','2026-12-05','2026-12-10',NULL,4800.00,2,2,21);
/*!40000 ALTER TABLE `orden_servicio` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `persona`
--

DROP TABLE IF EXISTS `persona`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `persona` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `apellido` varchar(100) NOT NULL,
  `email` varchar(100) DEFAULT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `persona`
--

LOCK TABLES `persona` WRITE;
/*!40000 ALTER TABLE `persona` DISABLE KEYS */;
INSERT INTO `persona` VALUES (1,'Sin nombre','Sin apellido','alexdanielkelm@gmail.com','03755534222'),(2,'Carlos','López','carlos.lopez@empresa.com','3764-123456'),(3,'María','González','maria.gonzalez@empresa.com','3764-234567'),(4,'Roberto','Martínez','roberto.martinez@empresa.com','3764-345678'),(5,'Ana','Silva','ana.silva@empresa.com','3764-456789'),(6,'Sin nombre','Sin apellido','iagnxd@gmail.com','03755534222'),(7,'Sin nombre','Sin apellido','iagnxd2@gmail.com','03755534221'),(8,'Lucía','Pérez','lucia.perez@example.test','3700000001'),(9,'Marcos','Ríos','marcos.rios@example.test','3700000002'),(10,'Sofía','Gómez','sofia.gomez@example.test','3700000003'),(12,'Alex','Kelm','alexdanielkelm@gmail.com','03755534222');
/*!40000 ALTER TABLE `persona` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `persona_referencia`
--

DROP TABLE IF EXISTS `persona_referencia`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `persona_referencia` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `persona_id` int(11) NOT NULL,
  `cliente_id` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_referencia_persona` (`persona_id`),
  KEY `idx_referencia_cliente` (`cliente_id`),
  CONSTRAINT `fk_referencia_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_referencia_persona` FOREIGN KEY (`persona_id`) REFERENCES `persona` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `persona_referencia`
--

LOCK TABLES `persona_referencia` WRITE;
/*!40000 ALTER TABLE `persona_referencia` DISABLE KEYS */;
/*!40000 ALTER TABLE `persona_referencia` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `reclamos`
--

DROP TABLE IF EXISTS `reclamos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reclamos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `detalles` varchar(400) DEFAULT NULL,
  `fecha` date DEFAULT NULL,
  `visita_tecnica_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reclamo_visita_tecnica` (`visita_tecnica_id`),
  CONSTRAINT `fk_reclamo_visita_tecnica` FOREIGN KEY (`visita_tecnica_id`) REFERENCES `visita_tecnica` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `reclamos`
--

LOCK TABLES `reclamos` WRITE;
/*!40000 ALTER TABLE `reclamos` DISABLE KEYS */;
INSERT INTO `reclamos` VALUES (14,'Reclamo asociado a la orden #3','2026-12-10',1),(15,'Reclamo asociado a la orden #4','2026-12-10',2),(16,'Reclamo asociado a la orden #5','2026-12-10',3),(17,'Reclamo asociado a la orden #6','2026-12-10',4),(18,'Reclamo asociado a la orden #7','2026-12-10',5),(19,'Reclamo asociado a la orden #8','2026-12-10',6),(20,'Reclamo asociado a la orden #9','2026-12-10',7),(21,'Reclamo asociado a la orden #10','2026-12-10',8);
/*!40000 ALTER TABLE `reclamos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tecnico`
--

DROP TABLE IF EXISTS `tecnico`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tecnico` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `persona_id` int(11) NOT NULL,
  `fecha_creacion` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_tecnico_persona` (`persona_id`),
  CONSTRAINT `fk_tecnico_persona` FOREIGN KEY (`persona_id`) REFERENCES `persona` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tecnico`
--

LOCK TABLES `tecnico` WRITE;
/*!40000 ALTER TABLE `tecnico` DISABLE KEYS */;
INSERT INTO `tecnico` VALUES (1,2,NULL),(2,3,NULL),(3,4,NULL),(4,5,NULL),(6,12,'2026-12-13 05:41:09');
/*!40000 ALTER TABLE `tecnico` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tipo_servicio`
--

DROP TABLE IF EXISTS `tipo_servicio`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tipo_servicio` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `detalle` varchar(100) DEFAULT NULL,
  `precio_estimado` decimal(10,2) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tipo_servicio`
--

LOCK TABLES `tipo_servicio` WRITE;
/*!40000 ALTER TABLE `tipo_servicio` DISABLE KEYS */;
INSERT INTO `tipo_servicio` VALUES (1,'Instalación eléctrica',5000.00),(2,'Reparación de equipos',3000.00),(3,'Mantenimiento preventivo',2500.00),(4,'Instalación de red',4000.00),(5,'Consultoría técnica',3500.00),(6,'Instalación eléctrica',5000.00),(7,'Reparación de equipos',3000.00),(8,'Mantenimiento preventivo',2500.00),(9,'Instalación de red',4000.00),(10,'Consultoría técnica',3500.00);
/*!40000 ALTER TABLE `tipo_servicio` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuario`
--

DROP TABLE IF EXISTS `usuario`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuario` (
  `id_usuario` int(11) NOT NULL AUTO_INCREMENT,
  `usuario` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `rol` enum('admin','tecnico','usuario','supervisor','empleado') DEFAULT 'empleado',
  `activo` tinyint(1) DEFAULT 1,
  `fecha_creacion` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `usuario` (`usuario`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuario`
--

LOCK TABLES `usuario` WRITE;
/*!40000 ALTER TABLE `usuario` DISABLE KEYS */;
INSERT INTO `usuario` VALUES (1,'admin','$2b$10$lQMunOSHDN.nicXFADO.N.ComEDs.yvQLxBpH.rGprMfB4jO7mBui','admin',1,'2025-11-18 05:47:22'),(2,'empleado','$2b$10$WGYe5tHVbGyTPqvnXNTgMOPtdcrgwP2PxsPfIuopFmJ1NccV6An8S','tecnico',1,'2026-12-04 22:15:36'),(3,'admin2','$2b$10$Bl0irqBHQqOA2otrMwjrYetxHDKqKyEXtJ/VENkpZf0ETcPgs9T6a','admin',1,'2026-12-05 22:20:17'),(4,'usuario comun','$2b$10$YJUFY4PLbFx.b/kzwo1.duZKo0o/oAjbXuj04s5x4KMtKwvBTH8JC','admin',0,'2026-12-13 02:11:24');
/*!40000 ALTER TABLE `usuario` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `visita_tecnica`
--

DROP TABLE IF EXISTS `visita_tecnica`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `visita_tecnica` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `fecha_visita` date DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  `orden_servicio_id` int(11) NOT NULL,
  `hora_inicio` time DEFAULT NULL,
  `hora_cierre` time DEFAULT NULL,
  `direccion` varchar(255) DEFAULT NULL,
  `descripcion` text DEFAULT NULL,
  `estado` varchar(30) NOT NULL DEFAULT 'programada',
  PRIMARY KEY (`id`),
  KEY `idx_visita_orden` (`orden_servicio_id`),
  CONSTRAINT `fk_visita_orden` FOREIGN KEY (`orden_servicio_id`) REFERENCES `orden_servicio` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `visita_tecnica`
--

LOCK TABLES `visita_tecnica` WRITE;
/*!40000 ALTER TABLE `visita_tecnica` DISABLE KEYS */;
INSERT INTO `visita_tecnica` VALUES (1,'2026-12-10','completado',3,'18:08:00','18:15:00','Av.Italia 123','reparacion','programada'),(2,'2025-11-27',NULL,4,NULL,NULL,NULL,'Visita t?cnica para orden #4','programada'),(3,'2026-10-28',NULL,5,'09:00:00','10:00:00',NULL,'Visita t?cnica para orden #5','completada'),(4,'2026-11-10',NULL,6,'09:00:00','10:00:00',NULL,'Visita t?cnica para orden #6','completada'),(5,'2026-12-12',NULL,7,NULL,NULL,NULL,'Visita t?cnica para orden #7','programada'),(6,'2026-11-03',NULL,8,'09:00:00','10:00:00',NULL,'Visita t?cnica para orden #8','completada'),(7,'2026-12-07',NULL,9,NULL,NULL,NULL,'Visita t?cnica para orden #9','en_proceso'),(8,'2026-12-10',NULL,10,NULL,NULL,NULL,'Visita t?cnica para orden #10','programada');
/*!40000 ALTER TABLE `visita_tecnica` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-15 11:09:35
