-- MySQL dump 10.13  Distrib 26.7.0, for Win64 (x86_64)
--
-- Host: localhost    Database: blood_donation_platform
-- ------------------------------------------------------
-- Server version	26.7.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `admin`
--

DROP TABLE IF EXISTS `admin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin` (
  `admin_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`admin_id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `blood_bank`
--

DROP TABLE IF EXISTS `blood_bank`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `blood_bank` (
  `blood_bank_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `license_no` varchar(100) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `email` varchar(150) NOT NULL,
  `address` varchar(255) NOT NULL,
  `latitude` decimal(10,8) NOT NULL,
  `longitude` decimal(11,8) NOT NULL,
  `password` varchar(255) NOT NULL,
  `verification_status` enum('Pending','Verified','Rejected','Suspended') DEFAULT 'Pending',
  `verified_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`blood_bank_id`),
  UNIQUE KEY `license_no` (`license_no`),
  UNIQUE KEY `email` (`email`),
  KEY `verified_by` (`verified_by`),
  CONSTRAINT `blood_bank_ibfk_1` FOREIGN KEY (`verified_by`) REFERENCES `admin` (`admin_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `camp_collections`
--

DROP TABLE IF EXISTS `camp_collections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `camp_collections` (
  `collection_id` int NOT NULL AUTO_INCREMENT,
  `camp_id` int NOT NULL,
  `blood_group` enum('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
  `units_collected` int NOT NULL DEFAULT '0',
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`collection_id`),
  UNIQUE KEY `unique_camp_blood_group` (`camp_id`,`blood_group`),
  CONSTRAINT `fk_collection_camp` FOREIGN KEY (`camp_id`) REFERENCES `donation_camps` (`camp_id`),
  CONSTRAINT `chk_units_collected` CHECK ((`units_collected` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `camp_participants`
--

DROP TABLE IF EXISTS `camp_participants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `camp_participants` (
  `participation_id` int NOT NULL AUTO_INCREMENT,
  `camp_id` int NOT NULL,
  `donor_id` int DEFAULT NULL,
  `donor_name` varchar(100) DEFAULT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `participation_type` enum('RSVP','Walk-in') NOT NULL,
  `rsvp_status` enum('Pending','Confirmed','Declined') DEFAULT NULL,
  `attendance_status` enum('Not Marked','Attended','Absent') NOT NULL DEFAULT 'Not Marked',
  `donation_status` enum('Not Donated','Donated') NOT NULL DEFAULT 'Not Donated',
  `donation_date` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `blood_group` varchar(5) DEFAULT NULL,
  PRIMARY KEY (`participation_id`),
  UNIQUE KEY `unique_camp_donor` (`camp_id`,`donor_id`),
  KEY `fk_participant_donor` (`donor_id`),
  CONSTRAINT `fk_participant_camp` FOREIGN KEY (`camp_id`) REFERENCES `donation_camps` (`camp_id`),
  CONSTRAINT `fk_participant_donor` FOREIGN KEY (`donor_id`) REFERENCES `donor` (`donor_id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `donation_camps`
--

DROP TABLE IF EXISTS `donation_camps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `donation_camps` (
  `camp_id` int NOT NULL AUTO_INCREMENT,
  `blood_bank_id` int NOT NULL,
  `camp_name` varchar(150) NOT NULL,
  `description` text,
  `camp_date` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `venue` varchar(255) NOT NULL,
  `latitude` decimal(10,8) NOT NULL,
  `longitude` decimal(11,8) NOT NULL,
  `status` enum('Scheduled','Cancelled','Completed') DEFAULT 'Scheduled',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`camp_id`),
  KEY `blood_bank_id` (`blood_bank_id`),
  CONSTRAINT `donation_camps_ibfk_1` FOREIGN KEY (`blood_bank_id`) REFERENCES `blood_bank` (`blood_bank_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `donor`
--

DROP TABLE IF EXISTS `donor`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `donor` (
  `donor_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `age` int NOT NULL,
  `gender` varchar(20) DEFAULT NULL,
  `blood_group` varchar(5) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `address` varchar(255) NOT NULL,
  `latitude` decimal(10,8) NOT NULL,
  `longitude` decimal(11,8) NOT NULL,
  `registration_source` enum('Individual','Hospital','Blood Bank') NOT NULL,
  `supporting_document` varchar(255) DEFAULT NULL,
  `document_type` varchar(100) DEFAULT NULL,
  `verification_status` enum('Pending','Verified','Rejected') DEFAULT 'Pending',
  `availability_status` enum('Available','Unavailable') DEFAULT 'Available',
  `last_donation_date` date DEFAULT NULL,
  `total_donations` int DEFAULT '0',
  `emergency_response_count` int DEFAULT '0',
  `camp_participation_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `registered_by_id` int DEFAULT NULL,
  `verified_by_id` int DEFAULT NULL,
  `verified_by_role` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`donor_id`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `donor_matches`
--

DROP TABLE IF EXISTS `donor_matches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `donor_matches` (
  `match_id` int NOT NULL AUTO_INCREMENT,
  `request_id` int NOT NULL,
  `donor_id` int NOT NULL,
  `distance_km` decimal(6,2) NOT NULL,
  `match_status` enum('Matched','Notified','Completed','Rejected') DEFAULT 'Matched',
  `donor_response` enum('Pending','Accepted','Rejected','No Response') DEFAULT 'Pending',
  `response_at` datetime DEFAULT NULL,
  `donation_status` enum('Pending','Donated','Not Donated') DEFAULT 'Pending',
  PRIMARY KEY (`match_id`),
  UNIQUE KEY `request_id` (`request_id`,`donor_id`),
  KEY `donor_id` (`donor_id`),
  CONSTRAINT `donor_matches_ibfk_1` FOREIGN KEY (`request_id`) REFERENCES `emergency_requests` (`request_id`) ON DELETE CASCADE,
  CONSTRAINT `donor_matches_ibfk_2` FOREIGN KEY (`donor_id`) REFERENCES `donor` (`donor_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=27 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `emergency_requests`
--

DROP TABLE IF EXISTS `emergency_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `emergency_requests` (
  `request_id` int NOT NULL AUTO_INCREMENT,
  `hospital_id` int NOT NULL,
  `blood_group` varchar(5) NOT NULL,
  `urgency` enum('Normal','Urgent','Critical') NOT NULL,
  `request_status` enum('Open','Fulfilled','Cancelled') DEFAULT 'Open',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `description` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`request_id`),
  KEY `hospital_id` (`hospital_id`),
  CONSTRAINT `emergency_requests_ibfk_1` FOREIGN KEY (`hospital_id`) REFERENCES `hospital` (`hospital_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `hospital`
--

DROP TABLE IF EXISTS `hospital`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `hospital` (
  `hospital_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `registration_no` varchar(100) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `email` varchar(150) NOT NULL,
  `address` varchar(255) NOT NULL,
  `latitude` decimal(10,8) NOT NULL,
  `longitude` decimal(11,8) NOT NULL,
  `password` varchar(255) NOT NULL,
  `verification_status` enum('Pending','Verified','Rejected','Suspended') DEFAULT 'Pending',
  `verified_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`hospital_id`),
  UNIQUE KEY `registration_no` (`registration_no`),
  UNIQUE KEY `email` (`email`),
  KEY `verified_by` (`verified_by`),
  CONSTRAINT `hospital_ibfk_1` FOREIGN KEY (`verified_by`) REFERENCES `admin` (`admin_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `hospital_notifications`
--

DROP TABLE IF EXISTS `hospital_notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `hospital_notifications` (
  `notification_id` int NOT NULL AUTO_INCREMENT,
  `hospital_id` int NOT NULL,
  `request_id` int NOT NULL,
  `donor_id` int NOT NULL,
  `notification_type` enum('Donor Accepted','Donor Rejected') NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`notification_id`),
  KEY `hospital_id` (`hospital_id`),
  KEY `request_id` (`request_id`),
  KEY `donor_id` (`donor_id`),
  CONSTRAINT `hospital_notifications_ibfk_1` FOREIGN KEY (`hospital_id`) REFERENCES `hospital` (`hospital_id`),
  CONSTRAINT `hospital_notifications_ibfk_2` FOREIGN KEY (`request_id`) REFERENCES `emergency_requests` (`request_id`),
  CONSTRAINT `hospital_notifications_ibfk_3` FOREIGN KEY (`donor_id`) REFERENCES `donor` (`donor_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `notification_id` int NOT NULL AUTO_INCREMENT,
  `donor_id` int NOT NULL,
  `request_id` int DEFAULT NULL,
  `blood_bank_id` int DEFAULT NULL,
  `notification_type` enum('Emergency SOS','Donation Camp') NOT NULL,
  `message` text NOT NULL,
  `event_date` datetime DEFAULT NULL,
  `location` varchar(255) DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `response` enum('Pending','Interested','Not Interested','Accepted','Rejected','No Response') DEFAULT 'Pending',
  `response_at` datetime DEFAULT NULL,
  `response_token_hash` char(64) DEFAULT NULL,
  `token_expires_at` datetime DEFAULT NULL,
  `token_used_at` datetime DEFAULT NULL,
  `camp_id` int DEFAULT NULL,
  PRIMARY KEY (`notification_id`),
  UNIQUE KEY `response_token_hash` (`response_token_hash`),
  KEY `donor_id` (`donor_id`),
  KEY `request_id` (`request_id`),
  KEY `blood_bank_id` (`blood_bank_id`),
  KEY `fk_notification_camp` (`camp_id`),
  CONSTRAINT `fk_notification_camp` FOREIGN KEY (`camp_id`) REFERENCES `donation_camps` (`camp_id`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`donor_id`) REFERENCES `donor` (`donor_id`) ON DELETE CASCADE,
  CONSTRAINT `notifications_ibfk_2` FOREIGN KEY (`request_id`) REFERENCES `emergency_requests` (`request_id`) ON DELETE SET NULL,
  CONSTRAINT `notifications_ibfk_3` FOREIGN KEY (`blood_bank_id`) REFERENCES `blood_bank` (`blood_bank_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=45 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-13 11:32:35
