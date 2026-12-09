output "public_ip" {
  description = "EC2 の公開 IP"
  value       = aws_instance.app.public_ip
}

output "ssh_command" {
  description = "接続コマンド(PowerShell で実行する)"
  value       = "ssh -i $HOME\\.ssh\\taskapp ec2-user@${aws_instance.app.public_ip}"
}

output "app_url" {
  description = "画面を開く URL(自分の IP からだけ開ける)"
  value       = "http://${aws_instance.app.public_ip}/"
}

output "db_name" {
  description = "DB の名前"
  value       = aws_db_instance.app.db_name
}

output "db_username" {
  description = "DB のユーザー名(パスワードは、保管庫にある)"
  value       = aws_db_instance.app.username
}

output "db_host" {
  description = "RDS の接続先(EC2 からだけ接続できる)"
  value       = aws_db_instance.app.address
}

output "db_secret_arn" {
  description = "DB のパスワードの保管先(中身は出力しない)"
  value       = aws_db_instance.app.master_user_secret[0].secret_arn
}
