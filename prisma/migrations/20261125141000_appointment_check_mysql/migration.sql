ALTER TABLE `appointments`
  ADD CONSTRAINT `appointments_end_after_start` CHECK (`end_at` > `start_at`);
