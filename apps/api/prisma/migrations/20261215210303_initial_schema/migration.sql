-- CreateTable
CREATE TABLE `users` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `photo` VARCHAR(255) NULL,
    `name` VARCHAR(255) NULL,
    `email` VARCHAR(255) NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `emailVerifiedAt` TIMESTAMP(0) NULL,
    `password` VARCHAR(255) NULL,
    `contact` VARCHAR(255) NULL,
    `emergencyContact` VARCHAR(20) NULL,
    `dob` DATE NULL,
    `gender` ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL DEFAULT 'MALE',
    `address` TEXT NULL,
    `country` VARCHAR(255) NULL,
    `city` VARCHAR(255) NULL,
    `state` VARCHAR(255) NULL,
    `pincode` INTEGER NULL,
    `joiningDate` DATE NULL,
    `rememberToken` VARCHAR(100) NULL,
    `refreshTokenHash` CHAR(64) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `guardName` VARCHAR(255) NOT NULL DEFAULT 'web',
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    UNIQUE INDEX `roles_name_guardName_key`(`name`, `guardName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `guardName` VARCHAR(255) NOT NULL DEFAULT 'web',
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    UNIQUE INDEX `permissions_name_guardName_key`(`name`, `guardName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `model_has_roles` (
    `roleId` BIGINT NOT NULL,
    `modelType` VARCHAR(255) NOT NULL,
    `modelId` BIGINT NOT NULL,
    `teamId` BIGINT NULL,

    INDEX `model_has_roles_modelId_modelType_idx`(`modelId`, `modelType`),
    INDEX `model_has_roles_teamId_idx`(`teamId`),
    PRIMARY KEY (`roleId`, `modelType`, `modelId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `model_has_permissions` (
    `permissionId` BIGINT NOT NULL,
    `modelType` VARCHAR(255) NOT NULL,
    `modelId` BIGINT NOT NULL,
    `teamId` BIGINT NULL,

    INDEX `model_has_permissions_modelId_modelType_idx`(`modelId`, `modelType`),
    INDEX `model_has_permissions_teamId_idx`(`teamId`),
    PRIMARY KEY (`permissionId`, `modelType`, `modelId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_has_permissions` (
    `permissionId` BIGINT NOT NULL,
    `roleId` BIGINT NOT NULL,

    PRIMARY KEY (`permissionId`, `roleId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `services` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `services_name_key`(`name`),
    INDEX `services_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `plans` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `serviceId` BIGINT NOT NULL,
    `name` VARCHAR(255) NULL,
    `code` VARCHAR(255) NULL,
    `description` TEXT NULL,
    `days` INTEGER NULL,
    `amount` DECIMAL(12, 2) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `plans_name_key`(`name`),
    UNIQUE INDEX `plans_code_key`(`code`),
    INDEX `plans_serviceId_idx`(`serviceId`),
    INDEX `plans_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `members` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `photo` VARCHAR(255) NULL,
    `code` VARCHAR(255) NULL,
    `firstName` VARCHAR(255) NULL,
    `lastName` VARCHAR(255) NULL,
    `email` VARCHAR(255) NULL,
    `emailCommunicationEnabled` BOOLEAN NOT NULL DEFAULT true,
    `phone` VARCHAR(255) NULL,
    `emergencyContact` VARCHAR(255) NULL,
    `healthIssue` TEXT NULL,
    `gender` ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `dob` DATE NULL,
    `address` TEXT NULL,
    `country` VARCHAR(255) NULL,
    `city` VARCHAR(255) NULL,
    `state` VARCHAR(255) NULL,
    `pincode` TEXT NULL,
    `source` VARCHAR(255) NULL DEFAULT 'promotions',
    `goal` VARCHAR(255) NULL DEFAULT 'fitness',
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `enquiryId` BIGINT NULL,
    `joinedAt` TIMESTAMP(0) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `members_code_key`(`code`),
    UNIQUE INDEX `members_email_key`(`email`),
    UNIQUE INDEX `members_enquiryId_key`(`enquiryId`),
    INDEX `members_email_idx`(`email`),
    INDEX `members_phone_idx`(`phone`),
    INDEX `members_enquiryId_idx`(`enquiryId`),
    INDEX `members_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `subscriptions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `renewedFromSubscriptionId` BIGINT NULL,
    `memberId` BIGINT NOT NULL,
    `planId` BIGINT NOT NULL,
    `startDate` DATE NOT NULL,
    `endDate` DATE NOT NULL,
    `status` ENUM('UPCOMING', 'ONGOING', 'EXPIRING', 'EXPIRED', 'RENEWED', 'CANCELLED') NOT NULL DEFAULT 'ONGOING',
    `autoRenew` BOOLEAN NOT NULL DEFAULT false,
    `subscriptionFee` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `subscriptions_renewedFromSubscriptionId_key`(`renewedFromSubscriptionId`),
    INDEX `subscriptions_memberId_idx`(`memberId`),
    INDEX `subscriptions_planId_idx`(`planId`),
    INDEX `subscriptions_startDate_idx`(`startDate`),
    INDEX `subscriptions_endDate_idx`(`endDate`),
    INDEX `subscriptions_status_endDate_idx`(`status`, `endDate`),
    INDEX `subscriptions_deletedAt_idx`(`deletedAt`),
    UNIQUE INDEX `subscriptions_memberId_planId_startDate_key`(`memberId`, `planId`, `startDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(255) NOT NULL,
    `subscriptionId` BIGINT NOT NULL,
    `memberId` BIGINT NOT NULL,
    `date` DATE NOT NULL,
    `dueDate` DATE NULL,
    `paymentMethod` VARCHAR(255) NULL,
    `discount` DECIMAL(5, 2) NULL,
    `tax` DECIMAL(12, 2) NULL,
    `discountAmount` DECIMAL(12, 2) NULL,
    `discountNote` VARCHAR(255) NULL,
    `paidAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `totalAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `dueAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `subscriptionFee` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ISSUED', 'PAID', 'PARTIAL', 'OVERDUE', 'REFUND', 'CANCELLED') NOT NULL DEFAULT 'ISSUED',
    `issuedAt` TIMESTAMP(0) NULL,
    `paidAt` TIMESTAMP(0) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `invoices_number_key`(`number`),
    UNIQUE INDEX `invoices_subscriptionId_key`(`subscriptionId`),
    INDEX `invoices_subscriptionId_idx`(`subscriptionId`),
    INDEX `invoices_memberId_idx`(`memberId`),
    INDEX `invoices_date_idx`(`date`),
    INDEX `invoices_status_date_idx`(`status`, `date`),
    INDEX `invoices_status_dueDate_idx`(`status`, `dueDate`),
    INDEX `invoices_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_transactions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `invoiceId` BIGINT NOT NULL,
    `type` ENUM('PAYMENT', 'REFUND') NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `occurredAt` TIMESTAMP(0) NOT NULL,
    `paymentMethod` VARCHAR(255) NULL,
    `note` TEXT NULL,
    `referenceId` VARCHAR(255) NULL,
    `createdById` BIGINT NULL,
    `submissionKey` VARCHAR(64) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `invoice_transactions_occurredAt_type_idx`(`occurredAt`, `type`),
    INDEX `invoice_transactions_invoiceId_occurredAt_idx`(`invoiceId`, `occurredAt`),
    INDEX `invoice_transactions_deletedAt_idx`(`deletedAt`),
    UNIQUE INDEX `invoice_transactions_invoiceId_submissionKey_key`(`invoiceId`, `submissionKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiries` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `userId` BIGINT NOT NULL,
    `firstName` VARCHAR(255) NULL,
    `lastName` VARCHAR(255) NULL,
    `email` VARCHAR(255) NULL,
    `phone` VARCHAR(255) NULL,
    `date` DATE NULL,
    `gender` ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL DEFAULT 'MALE',
    `dob` DATE NULL,
    `address` TEXT NULL,
    `country` VARCHAR(255) NULL,
    `city` VARCHAR(255) NULL,
    `state` VARCHAR(255) NULL,
    `pincode` TEXT NULL,
    `status` ENUM('LEAD', 'FOLLOW_UP_SCHEDULED', 'MEMBER', 'LOST') NOT NULL DEFAULT 'LEAD',
    `interestedIn` JSON NULL,
    `source` VARCHAR(255) NULL,
    `goal` VARCHAR(255) NULL,
    `startBy` DATE NULL,
    `lostReason` TEXT NULL,
    `convertedAt` TIMESTAMP(0) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `enquiries_email_key`(`email`),
    INDEX `enquiries_userId_idx`(`userId`),
    INDEX `enquiries_email_idx`(`email`),
    INDEX `enquiries_phone_idx`(`phone`),
    INDEX `enquiries_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `enquiries_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `follow_ups` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `enquiryId` BIGINT NOT NULL,
    `userId` BIGINT NULL,
    `scheduleDate` DATE NULL,
    `method` ENUM('CALL', 'EMAIL', 'IN_PERSON', 'WHATSAPP', 'OTHER') NOT NULL DEFAULT 'CALL',
    `outcome` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'DONE') NOT NULL DEFAULT 'PENDING',
    `completedAt` TIMESTAMP(0) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `follow_ups_enquiryId_idx`(`enquiryId`),
    INDEX `follow_ups_userId_idx`(`userId`),
    INDEX `follow_ups_enquiryId_status_scheduleDate_idx`(`enquiryId`, `status`, `scheduleDate`),
    INDEX `follow_ups_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expenses` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `date` DATE NOT NULL,
    `dueDate` DATE NULL,
    `paidAt` TIMESTAMP(0) NULL,
    `category` VARCHAR(100) NOT NULL,
    `status` ENUM('PENDING', 'PAID', 'OVERDUE') NOT NULL DEFAULT 'PENDING',
    `vendor` VARCHAR(255) NULL,
    `notes` TEXT NULL,
    `paymentMethod` VARCHAR(50) NULL,
    `paymentReference` VARCHAR(255) NULL,
    `receiptPath` VARCHAR(255) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `expenses_name_idx`(`name`),
    INDEX `expenses_date_idx`(`date`),
    INDEX `expenses_category_idx`(`category`),
    INDEX `expenses_status_idx`(`status`),
    INDEX `expenses_status_paidAt_idx`(`status`, `paidAt`),
    INDEX `expenses_status_dueDate_idx`(`status`, `dueDate`),
    INDEX `expenses_deletedAt_idx`(`deletedAt`),
    UNIQUE INDEX `expenses_name_date_key`(`name`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendances` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `memberId` BIGINT NOT NULL,
    `subscriptionId` BIGINT NULL,
    `checkedInById` BIGINT NULL,
    `visitedOn` DATE NOT NULL,
    `checkedInAt` TIMESTAMP(0) NOT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `attendances_memberId_checkedInAt_idx`(`memberId`, `checkedInAt`),
    INDEX `attendances_visitedOn_checkedInAt_idx`(`visitedOn`, `checkedInAt`),
    INDEX `attendances_deletedAt_idx`(`deletedAt`),
    UNIQUE INDEX `attendances_memberId_visitedOn_key`(`memberId`, `visitedOn`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_attendances` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `staffId` BIGINT NOT NULL,
    `checkedInById` BIGINT NULL,
    `visitedOn` DATE NOT NULL,
    `checkedInAt` TIMESTAMP(0) NOT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `staff_attendances_staffId_checkedInAt_idx`(`staffId`, `checkedInAt`),
    INDEX `staff_attendances_visitedOn_checkedInAt_idx`(`visitedOn`, `checkedInAt`),
    INDEX `staff_attendances_deletedAt_idx`(`deletedAt`),
    UNIQUE INDEX `staff_attendances_staffId_visitedOn_key`(`staffId`, `visitedOn`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_leaves` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `staffId` BIGINT NOT NULL,
    `type` ENUM('ANNUAL', 'SICK', 'CASUAL', 'MATERNITY', 'PATERNITY', 'UNPAID', 'OTHER') NOT NULL,
    `startDate` DATE NOT NULL,
    `endDate` DATE NOT NULL,
    `reason` TEXT NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `reviewedById` BIGINT NULL,
    `reviewedAt` TIMESTAMP(0) NULL,
    `reviewNote` TEXT NULL,
    `cancelledById` BIGINT NULL,
    `cancelledAt` TIMESTAMP(0) NULL,
    `cancellationReason` TEXT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `staff_leaves_staffId_startDate_endDate_idx`(`staffId`, `startDate`, `endDate`),
    INDEX `staff_leaves_status_startDate_idx`(`status`, `startDate`),
    INDEX `staff_leaves_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_activities` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `userId` BIGINT NOT NULL,
    `subjectType` VARCHAR(255) NOT NULL,
    `subjectId` BIGINT NOT NULL,
    `activityType` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `metadata` JSON NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `staff_activities_userId_idx`(`userId`),
    INDEX `staff_activities_subjectType_subjectId_idx`(`subjectType`, `subjectId`),
    INDEX `staff_activities_activityType_idx`(`activityType`),
    INDEX `staff_activities_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `communication_templates` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(255) NOT NULL,
    `event` VARCHAR(255) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `channel` ENUM('EMAIL', 'SMS', 'WHATSAPP') NOT NULL DEFAULT 'EMAIL',
    `subject` VARCHAR(150) NOT NULL,
    `body` TEXT NOT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `communication_templates_key_key`(`key`),
    INDEX `communication_templates_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `communication_deliveries` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `communicationTemplateId` BIGINT NOT NULL,
    `actorId` BIGINT NULL,
    `relatedType` VARCHAR(255) NULL,
    `relatedId` BIGINT NULL,
    `channel` ENUM('EMAIL', 'SMS', 'WHATSAPP') NOT NULL DEFAULT 'EMAIL',
    `recipient` VARCHAR(255) NOT NULL,
    `subject` VARCHAR(150) NULL,
    `status` ENUM('PENDING', 'SENT', 'FAILED', 'BOUNCED', 'OPENED', 'CLICKED') NOT NULL,
    `isTest` BOOLEAN NOT NULL DEFAULT false,
    `queuedAt` TIMESTAMP(0) NULL,
    `sentAt` TIMESTAMP(0) NULL,
    `failedAt` TIMESTAMP(0) NULL,
    `failureReason` TEXT NULL,
    `retryPayload` TEXT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    INDEX `communication_deliveries_status_queuedAt_idx`(`status`, `queuedAt`),
    INDEX `communication_deliveries_communicationTemplateId_queuedAt_idx`(`communicationTemplateId`, `queuedAt`),
    INDEX `communication_deliveries_recipient_queuedAt_idx`(`recipient`, `queuedAt`),
    INDEX `communication_deliveries_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `communication_automations` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `event` VARCHAR(255) NOT NULL,
    `communicationTemplateId` BIGINT NOT NULL,
    `isEnabled` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,
    `deletedAt` TIMESTAMP(0) NULL,

    UNIQUE INDEX `communication_automations_event_key`(`event`),
    INDEX `communication_automations_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activity_log` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `logName` VARCHAR(255) NULL,
    `description` TEXT NOT NULL,
    `subjectType` VARCHAR(255) NULL,
    `subjectId` BIGINT NULL,
    `event` VARCHAR(255) NULL,
    `causerType` VARCHAR(255) NULL,
    `causerId` BIGINT NULL,
    `attributeChanges` JSON NULL,
    `properties` JSON NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    INDEX `activity_log_logName_idx`(`logName`),
    INDEX `activity_log_subjectType_subjectId_idx`(`subjectType`, `subjectId`),
    INDEX `activity_log_causerType_causerId_idx`(`causerType`, `causerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `personal_access_tokens` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `tokenableType` VARCHAR(255) NOT NULL,
    `tokenableId` BIGINT NOT NULL,
    `name` TEXT NOT NULL,
    `token` VARCHAR(64) NOT NULL,
    `abilities` JSON NULL,
    `lastUsedAt` TIMESTAMP(0) NULL,
    `expiresAt` TIMESTAMP(0) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    UNIQUE INDEX `personal_access_tokens_token_key`(`token`),
    INDEX `personal_access_tokens_tokenableType_tokenableId_idx`(`tokenableType`, `tokenableId`),
    INDEX `personal_access_tokens_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` VARCHAR(36) NOT NULL,
    `type` VARCHAR(255) NOT NULL,
    `notifiableType` VARCHAR(255) NOT NULL,
    `notifiableId` BIGINT NOT NULL,
    `data` JSON NOT NULL,
    `readAt` TIMESTAMP(0) NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    INDEX `notifications_notifiableType_notifiableId_idx`(`notifiableType`, `notifiableId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cache` (
    `key` VARCHAR(255) NOT NULL,
    `value` TEXT NOT NULL,
    `expiration` INTEGER NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cache_locks` (
    `key` VARCHAR(255) NOT NULL,
    `owner` VARCHAR(255) NOT NULL,
    `expiration` INTEGER NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `jobs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `queue` VARCHAR(255) NOT NULL,
    `payload` TEXT NOT NULL,
    `attempts` INTEGER NOT NULL,
    `reservedAt` INTEGER NULL,
    `availableAt` INTEGER NOT NULL,
    `createdAt` INTEGER NOT NULL,

    INDEX `jobs_queue_idx`(`queue`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_batches` (
    `id` VARCHAR(255) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `totalJobs` INTEGER NOT NULL,
    `pendingJobs` INTEGER NOT NULL,
    `failedJobs` INTEGER NOT NULL,
    `failedJobIds` TEXT NOT NULL,
    `options` TEXT NULL,
    `cancelledAt` INTEGER NULL,
    `createdAt` INTEGER NOT NULL,
    `finishedAt` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `failed_jobs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(36) NOT NULL,
    `connection` TEXT NOT NULL,
    `queue` TEXT NOT NULL,
    `payload` TEXT NOT NULL,
    `exception` TEXT NOT NULL,
    `failedAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `failed_jobs_uuid_key`(`uuid`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `imports` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `completedAt` TIMESTAMP(0) NULL,
    `fileName` VARCHAR(255) NOT NULL,
    `filePath` TEXT NOT NULL,
    `importer` VARCHAR(255) NOT NULL,
    `processedRows` INTEGER NOT NULL DEFAULT 0,
    `totalRows` INTEGER NOT NULL,
    `successfulRows` INTEGER NOT NULL DEFAULT 0,
    `userId` BIGINT NOT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exports` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `completedAt` TIMESTAMP(0) NULL,
    `fileDisk` VARCHAR(255) NOT NULL,
    `fileName` VARCHAR(255) NULL,
    `exporter` VARCHAR(255) NOT NULL,
    `processedRows` INTEGER NOT NULL DEFAULT 0,
    `totalRows` INTEGER NOT NULL,
    `successfulRows` INTEGER NOT NULL DEFAULT 0,
    `userId` BIGINT NOT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `failed_import_rows` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `data` JSON NOT NULL,
    `importId` BIGINT NOT NULL,
    `validationError` TEXT NULL,
    `createdAt` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` TIMESTAMP(0) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `model_has_roles` ADD CONSTRAINT `model_has_roles_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `model_has_roles` ADD CONSTRAINT `model_has_roles_modelId_fkey` FOREIGN KEY (`modelId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `model_has_permissions` ADD CONSTRAINT `model_has_permissions_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `model_has_permissions` ADD CONSTRAINT `model_has_permissions_modelId_fkey` FOREIGN KEY (`modelId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_has_permissions` ADD CONSTRAINT `role_has_permissions_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_has_permissions` ADD CONSTRAINT `role_has_permissions_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `plans` ADD CONSTRAINT `plans_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `members` ADD CONSTRAINT `members_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `enquiries`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `plans`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_renewedFromSubscriptionId_fkey` FOREIGN KEY (`renewedFromSubscriptionId`) REFERENCES `subscriptions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_subscriptionId_fkey` FOREIGN KEY (`subscriptionId`) REFERENCES `subscriptions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_transactions` ADD CONSTRAINT `invoice_transactions_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_transactions` ADD CONSTRAINT `invoice_transactions_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `enquiries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendances` ADD CONSTRAINT `attendances_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendances` ADD CONSTRAINT `attendances_subscriptionId_fkey` FOREIGN KEY (`subscriptionId`) REFERENCES `subscriptions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendances` ADD CONSTRAINT `attendances_checkedInById_fkey` FOREIGN KEY (`checkedInById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_attendances` ADD CONSTRAINT `staff_attendances_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_attendances` ADD CONSTRAINT `staff_attendances_checkedInById_fkey` FOREIGN KEY (`checkedInById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_leaves` ADD CONSTRAINT `staff_leaves_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_leaves` ADD CONSTRAINT `staff_leaves_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_leaves` ADD CONSTRAINT `staff_leaves_cancelledById_fkey` FOREIGN KEY (`cancelledById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_activities` ADD CONSTRAINT `staff_activities_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `communication_deliveries` ADD CONSTRAINT `communication_deliveries_communicationTemplateId_fkey` FOREIGN KEY (`communicationTemplateId`) REFERENCES `communication_templates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `communication_deliveries` ADD CONSTRAINT `communication_deliveries_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `communication_automations` ADD CONSTRAINT `communication_automations_communicationTemplateId_fkey` FOREIGN KEY (`communicationTemplateId`) REFERENCES `communication_templates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imports` ADD CONSTRAINT `imports_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exports` ADD CONSTRAINT `exports_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `failed_import_rows` ADD CONSTRAINT `failed_import_rows_importId_fkey` FOREIGN KEY (`importId`) REFERENCES `imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
