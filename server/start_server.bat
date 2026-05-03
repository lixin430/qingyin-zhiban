@echo off
:: 解决CMD中文乱码问题
chcp 65001 > nul

:: 切换到项目根目录，注意这里是 /d 而不是 'd'，并且路径是文件夹
cd /d "D:\APP\zhibanwanqin\server"

:: 检查目录切换是否成功
if %errorlevel% neq 0 (
    echo 错误：无法切换到目录 D:\智伴\server，请检查路径是否正确！
    pause
    exit /b 1
)

:: 执行启动命令
:: 如果提示“npm不是内部或外部命令”，请将下面的 npm 替换为 npm 的完整路径，例如：
:: "C:\Program Files\nodejs\npm.cmd" start
npm start

:: 强制暂停，防止窗口闪退
pause