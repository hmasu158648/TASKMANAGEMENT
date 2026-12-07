variable "my_ip_cidr" {
  description = "SSH と HTTP を許可する自分の IP(末尾に /32 を付ける)"
  type        = string

  validation {
    condition     = can(cidrhost(var.my_ip_cidr, 0)) && endswith(var.my_ip_cidr, "/32")
    error_message = "my_ip_cidr は、203.0.113.10/32 のように、IP 1 つ分(/32)で指定してください。"
  }
}

variable "public_key_path" {
  description = "SSH の公開鍵ファイル(.pub)の場所"
  type        = string
  default     = "~/.ssh/taskapp.pub"
}
