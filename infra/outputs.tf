output "public_ip" {
  description = "EC2 の公開 IP"
  value       = aws_instance.app.public_ip
}

output "ssh_command" {
  description = "接続コマンド(PowerShell で実行する)"
  value       = "ssh -i $HOME\\.ssh\\taskapp ec2-user@${aws_instance.app.public_ip}"
}
