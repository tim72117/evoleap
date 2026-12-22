package main

// 研發基地 Omixor 題材資料(私人內容,只存在資料庫,不放進程式碼庫)的上傳。

import (
	"flag"
	"os"
)

// cmdOmixorTopicsPush 把本機的 JSON 檔上傳,覆蓋伺服器上整份題材。注意:不加 -api 就是寫到正式機。
func cmdOmixorTopicsPush(c *client, args []string) {
	fs := flag.NewFlagSet("omixor-topics push", flag.ExitOnError)
	file := fs.String("file", "", "題材 JSON 檔路徑")
	parse(fs, args, "file")
	data, err := os.ReadFile(*file)
	if err != nil {
		fatal("讀不到 %s: %v", *file, err)
	}
	var out any
	mustDo(c.doBody("PUT", "/api/studio/omixor-topics", data, &out))
	printJSON(out)
}
